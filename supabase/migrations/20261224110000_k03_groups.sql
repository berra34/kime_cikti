-- K03: Grup oluşturma, davetle katılma ve üye verilerine erişim.

-- Politikaların içinden group_members'ı RLS'ye takılmadan sorgulamak için
-- (politika kendi tablosunu sorgularsa sonsuz döngü oluşur).
create function private.is_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = (select auth.uid())
  );
$$;

create function private.is_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group_id and g.owner_id = (select auth.uid())
  );
$$;

grant usage on schema private to authenticated;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_owner(uuid) to authenticated;

create function public.create_group(
  p_name text,
  p_display_name text,
  p_gift_at timestamptz,
  p_budget numeric default null
)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group public.groups;
begin
  insert into public.groups (name, owner_id, gift_at, budget)
  values (btrim(p_name), auth.uid(), p_gift_at, p_budget)
  returning * into v_group;

  insert into public.group_members (group_id, user_id, display_name)
  values (v_group.id, auth.uid(), btrim(p_display_name));

  return v_group;
end;
$$;

create function public.join_group(p_invite_code text, p_display_name text)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group public.groups;
begin
  select * into v_group from public.groups g where g.invite_code = p_invite_code;
  if not found then
    raise exception 'INVALID_INVITE';
  end if;

  -- Davet linkine tekrar tıklayan üye, çekilişten sonra bile grubuna ulaşır.
  if private.is_member(v_group.id) then
    return v_group;
  end if;

  -- Çekiliş yapıldıysa lock_members_after_draw tetikleyicisi GROUP_LOCKED verir.
  -- on conflict: çift tıklamada iki istek aynı anda gelirse ikincisi hata almasın.
  insert into public.group_members (group_id, user_id, display_name)
  values (v_group.id, auth.uid(), btrim(p_display_name))
  on conflict do nothing;

  return v_group;
end;
$$;

grant execute on function public.create_group(text, text, timestamptz, numeric) to authenticated;
grant execute on function public.join_group(text, text) to authenticated;

-- groups: üyeler okur, yalnızca sahibi ayarları değiştirir. status, owner_id ve
-- invite_code sütunlarına güncelleme yetkisi verilmez.
grant select on public.groups to authenticated;
grant update (name, budget, gift_at) on public.groups to authenticated;

create policy "Üyeler grubunu görür" on public.groups
for select to authenticated
using (private.is_member(id));

-- Tahmin aşaması başladıktan sonra hediye tarihi değiştirilemez.
create policy "Sahip ayarları değiştirir" on public.groups
for update to authenticated
using (owner_id = (select auth.uid()) and status in ('lobby', 'drawn'))
with check (owner_id = (select auth.uid()));

-- group_members: üyeler birbirini görür, herkes yalnızca kendi adını değiştirir.
grant select on public.group_members to authenticated;
grant update (display_name) on public.group_members to authenticated;

create policy "Üyeler birbirini görür" on public.group_members
for select to authenticated
using (private.is_member(group_id));

create policy "Üye kendi adını değiştirir" on public.group_members
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- wishlists: herkes yalnızca kendi listesini görür ve yönetir. Hediyeyi alan kişi
-- alıcısının listesini K05'teki fonksiyonla görür. Üyelik, yabancı anahtarla zorunludur.
alter table public.wishlists alter column user_id set default auth.uid();
grant select, delete on public.wishlists to authenticated;
grant insert (group_id, user_id, kind, item) on public.wishlists to authenticated;
grant update (kind, item) on public.wishlists to authenticated;

create policy "Üye kendi listesini yönetir" on public.wishlists
for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- exclusions: yalnızca grup sahibi, yalnızca çekilişten önce.
grant select on public.exclusions to authenticated;

create policy "Sahip yasakları görür" on public.exclusions
for select to authenticated
using (private.is_owner(group_id));
