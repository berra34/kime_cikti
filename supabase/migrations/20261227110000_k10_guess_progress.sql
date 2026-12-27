-- K10: Tahmin ilerleme özeti (yalnızca grup sahibi, yalnızca guessing aşamasında)
-- Kimin tahmin yaptığı veya kimi seçtiği dönmez; sadece submitted_count ve total_members döner.

create or replace function public.get_guess_progress(p_group_id uuid)
returns table (
  submitted_count integer,
  total_members integer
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
  where g.id = p_group_id;

  if v_owner_id is null or v_owner_id <> v_uid then
    raise exception 'NOT_OWNER';
  end if;

  if v_status <> 'guessing' then
    raise exception 'INVALID_GROUP_STATUS';
  end if;

  return query
  select
    (select count(*)::integer from public.guesses gs where gs.group_id = p_group_id) as submitted_count,
    (select count(*)::integer from public.group_members gm where gm.group_id = p_group_id) as total_members;
end;
$$;

revoke all on function public.get_guess_progress(uuid) from public;
revoke all on function public.get_guess_progress(uuid) from anon;
grant execute on function public.get_guess_progress(uuid) to authenticated;
