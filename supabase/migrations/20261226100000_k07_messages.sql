-- K07: Anonim Soru-Cevap (security definer RPC fonksiyonları)
-- messages tablosuna doğrudan SELECT verilmez; giver_id alıcıya dönen veride yer almaz.

-- 1) Çekilişte eşleştiğim kişiye anonim soru gönder
create or replace function public.ask_anonymous_question(
  p_group_id uuid,
  p_question text
)
returns table (
  id uuid,
  question text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_clean text := btrim(coalesce(p_question, ''), E' \t\r\n');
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

  if char_length(v_clean) < 1 or char_length(v_clean) > 500 then
    raise exception 'INVALID_QUESTION_LENGTH' using errcode = '23514';
  end if;

  return query
  insert into public.messages (group_id, giver_id, question)
  values (p_group_id, v_uid, v_clean)
  returning messages.id, messages.question, messages.answer, messages.created_at, messages.answered_at;
end;
$$;

-- 2) Gönderdiğim anonim soruları ve cevaplarını listele
create or replace function public.get_my_sent_questions(p_group_id uuid)
returns table (
  id uuid,
  question text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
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
  select m.id, m.question, m.answer, m.created_at, m.answered_at
  from public.messages m
  where m.group_id = p_group_id
    and m.giver_id = v_uid
  order by m.created_at asc;
end;
$$;

-- 3) Bana gelen anonim soruları listele (giver_id kesinlikle dönülmez)
create or replace function public.get_my_received_questions(p_group_id uuid)
returns table (
  id uuid,
  question text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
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
  select m.id, m.question, m.answer, m.created_at, m.answered_at
  from public.messages m
  join public.assignments a
    on a.group_id = m.group_id
   and a.giver_id = m.giver_id
  where m.group_id = p_group_id
    and a.receiver_id = v_uid
  order by m.created_at asc;
end;
$$;

-- 4) Bana gelen bir anonim soruyu cevapla
create or replace function public.answer_anonymous_question(
  p_message_id uuid,
  p_answer text
)
returns table (
  id uuid,
  question text,
  answer text,
  created_at timestamptz,
  answered_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := btrim(coalesce(p_answer, ''), E' \t\r\n');
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if char_length(v_clean) < 1 or char_length(v_clean) > 500 then
    raise exception 'INVALID_ANSWER_LENGTH' using errcode = '23514';
  end if;

  return query
  update public.messages m
  set answer = v_clean,
      answered_at = now()
  from public.assignments a
  where m.id = p_message_id
    and a.group_id = m.group_id
    and a.giver_id = m.giver_id
    and a.receiver_id = v_uid
  returning m.id, m.question, m.answer, m.created_at, m.answered_at;

  if not found then
    raise exception 'NOT_FOUND_OR_FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

grant execute on function public.ask_anonymous_question(uuid, text) to authenticated;
grant execute on function public.get_my_sent_questions(uuid) to authenticated;
grant execute on function public.get_my_received_questions(uuid) to authenticated;
grant execute on function public.answer_anonymous_question(uuid, text) to authenticated;
