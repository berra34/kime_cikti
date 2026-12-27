-- K08: Hediye Hazırlık Durumu ve Toplu Ağaç İlerlemesi
-- gift_status tablosuna doğrudan SELECT verilmez; bireysel durumlar gizlenir.

-- 1) Kendi hediye hazırlık durumumu getir (satır yoksa 'not_selected')
create or replace function public.get_my_gift_status(p_group_id uuid)
returns table (
  state text,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_state text;
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  select gs.state::text, gs.updated_at
    into v_state, v_updated_at
  from public.gift_status gs
  where gs.group_id = p_group_id
    and gs.giver_id = v_uid;

  return query
  select coalesce(v_state, 'not_selected'), v_updated_at;
end;
$$;

-- 2) Kendi hediye hazırlık durumumu güncelle
create or replace function public.update_my_gift_status(
  p_group_id uuid,
  p_state text
)
returns table (
  state text,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  select g.status into v_status
  from public.groups g
  where g.id = p_group_id;

  if v_status is null or v_status = 'lobby' then
    raise exception 'NOT_DRAWN';
  end if;

  if p_state is null or p_state not in ('not_selected', 'selected', 'bought', 'wrapped') then
    raise exception 'INVALID_GIFT_STATE' using errcode = '23514';
  end if;

  return query
  insert into public.gift_status (group_id, giver_id, state, updated_at)
  values (p_group_id, v_uid, p_state::public.gift_state, now())
  on conflict (group_id, giver_id)
  do update set
    state = excluded.state,
    updated_at = excluded.updated_at
  returning gift_status.state::text, gift_status.updated_at;
end;
$$;

-- 3) Sadece toplu ilerleme özetini getir (kimin ne yaptığı gizli tutulur)
create or replace function public.get_group_gift_progress(p_group_id uuid)
returns table (
  total_members integer,
  wrapped_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  select
    (select count(*)::integer
     from public.group_members gm
     where gm.group_id = p_group_id) as total_members,
    (select count(*)::integer
     from public.gift_status gs
     where gs.group_id = p_group_id
       and gs.state = 'wrapped'::public.gift_state) as wrapped_count;
end;
$$;

grant execute on function public.get_my_gift_status(uuid) to authenticated;
grant execute on function public.update_my_gift_status(uuid, text) to authenticated;
grant execute on function public.get_group_gift_progress(uuid) to authenticated;
