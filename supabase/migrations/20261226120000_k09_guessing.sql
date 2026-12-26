-- K09: Hediye Günü Tahmin Oyunu ve Eşleşme Açılışı
-- guesses ve assignments tablolarına doğrudan SELECT verilmez.
-- Grup durum geçişleri: drawn -> guessing -> revealed

-- 1) Tahmin aşamasını başlat (yalnızca grup sahibi, gift_at sonrasında)
create or replace function public.start_guessing_phase(p_group_id uuid)
returns table (
  status text,
  gift_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner_id uuid;
  v_status text;
  v_gift_at timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  select g.owner_id, g.status, g.gift_at
    into v_owner_id, v_status, v_gift_at
  from public.groups g
  where g.id = p_group_id
  for update;

  if v_owner_id is null or v_owner_id <> v_uid then
    raise exception 'NOT_OWNER';
  end if;

  if v_status <> 'drawn' then
    raise exception 'INVALID_GROUP_STATUS';
  end if;

  if v_gift_at is not null and now() < v_gift_at then
    raise exception 'GIFT_DATE_NOT_REACHED';
  end if;

  update public.groups
  set status = 'guessing'
  where id = p_group_id;

  return query
  select 'guessing'::text, v_gift_at;
end;
$$;

-- 2) Tahmin kaydet (kişi başına tek tahmin, yalnızca guessing aşamasında)
create or replace function public.submit_guess(
  p_group_id uuid,
  p_guessed_giver_id uuid
)
returns table (
  guessed_giver_id uuid,
  created_at timestamptz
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
  where g.id = p_group_id
  for update;

  if v_status is null then
    raise exception 'NOT_MEMBER';
  end if;

  if v_status = 'revealed' then
    raise exception 'GUESSING_LOCKED';
  end if;

  if v_status <> 'guessing' then
    raise exception 'GUESSING_NOT_STARTED';
  end if;

  if p_guessed_giver_id = v_uid then
    raise exception 'CANNOT_GUESS_SELF' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = p_guessed_giver_id
  ) then
    raise exception 'INVALID_GUESS_TARGET' using errcode = '23503';
  end if;

  return query
  insert into public.guesses (group_id, guesser_id, guessed_giver_id, created_at)
  values (p_group_id, v_uid, p_guessed_giver_id, now())
  on conflict (group_id, guesser_id)
  do update set
    guessed_giver_id = excluded.guessed_giver_id,
    created_at = excluded.created_at
  returning guesses.guessed_giver_id, guesses.created_at;
end;
$$;

-- 3) Kendi tahminimi getir (sonuç bilgisi veya başkalarının tahmini dönmez)
create or replace function public.get_my_guess(p_group_id uuid)
returns table (
  guessed_giver_id uuid,
  created_at timestamptz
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
  select gs.guessed_giver_id, gs.created_at
  from public.guesses gs
  where gs.group_id = p_group_id
    and gs.guesser_id = v_uid;
end;
$$;

-- 4) Tahmin aşamasını kapat ve eşleşmeleri açıkla (yalnızca grup sahibi)
create or replace function public.reveal_matches(p_group_id uuid)
returns table (
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner_id uuid;
  v_status text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  select g.owner_id, g.status
    into v_owner_id, v_status
  from public.groups g
  where g.id = p_group_id
  for update;

  if v_owner_id is null or v_owner_id <> v_uid then
    raise exception 'NOT_OWNER';
  end if;

  if v_status <> 'guessing' then
    raise exception 'INVALID_GROUP_STATUS';
  end if;

  update public.groups
  set status = 'revealed'
  where id = p_group_id;

  return query
  select 'revealed'::text;
end;
$$;

-- 5) Açıklama sonrasında (status = 'revealed') tüm eşleşmeleri ve doğru tahminleri getir
create or replace function public.get_reveal_results(p_group_id uuid)
returns table (
  receiver_id uuid,
  receiver_name text,
  actual_giver_id uuid,
  actual_giver_name text,
  guessed_giver_id uuid,
  guessed_giver_name text,
  is_correct boolean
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

  if v_status is null or v_status <> 'revealed' then
    raise exception 'NOT_REVEALED';
  end if;

  return query
  select
    a.receiver_id,
    rec.display_name as receiver_name,
    a.giver_id as actual_giver_id,
    giv.display_name as actual_giver_name,
    gs.guessed_giver_id,
    gg.display_name as guessed_giver_name,
    coalesce(gs.guessed_giver_id = a.giver_id, false) as is_correct
  from public.assignments a
  join public.group_members rec
    on rec.group_id = a.group_id and rec.user_id = a.receiver_id
  join public.group_members giv
    on giv.group_id = a.group_id and giv.user_id = a.giver_id
  left join public.guesses gs
    on gs.group_id = a.group_id and gs.guesser_id = a.receiver_id
  left join public.group_members gg
    on gg.group_id = a.group_id and gg.user_id = gs.guessed_giver_id
  where a.group_id = p_group_id
  order by rec.display_name asc;
end;
$$;

grant execute on function public.start_guessing_phase(uuid) to authenticated;
grant execute on function public.submit_guess(uuid, uuid) to authenticated;
grant execute on function public.get_my_guess(uuid) to authenticated;
grant execute on function public.reveal_matches(uuid) to authenticated;
grant execute on function public.get_reveal_results(uuid) to authenticated;
