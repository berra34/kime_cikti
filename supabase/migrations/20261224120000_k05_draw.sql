-- K05: Yasaklı eşleşmeler, gizli çekiliş ve kişinin kendi sonucunu okuması.
-- assignments tablosuna istemci yetkisi verilmez; tek okuma yolu get_my_assignment'tır.

-- Çağıranın grup sahibi ve grubun lobby durumunda olduğunu doğrular, grup satırını kilitler.
-- Kilit sayesinde aynı gruptaki çekiliş, katılma ve yasak değişiklikleri sıraya girer.
create function private.lock_lobby_as_owner(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group public.groups;
begin
  select * into v_group from public.groups g where g.id = p_group_id for update;
  -- Var olmayan grup ile yetkisiz grup aynı hatayı verir; grup kimliği yoklanamaz.
  if v_group.owner_id is distinct from auth.uid() or auth.uid() is null then
    raise exception 'NOT_OWNER';
  end if;
  if v_group.status <> 'lobby' then
    raise exception 'ALREADY_DRAWN';
  end if;
end;
$$;

create function public.add_exclusion(p_group_id uuid, p_user_1 uuid, p_user_2 uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_lobby_as_owner(p_group_id);
  insert into public.exclusions (group_id, user_a, user_b)
  values (p_group_id, least(p_user_1, p_user_2), greatest(p_user_1, p_user_2))
  on conflict do nothing;
end;
$$;

create function public.remove_exclusion(p_group_id uuid, p_user_1 uuid, p_user_2 uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_lobby_as_owner(p_group_id);
  delete from public.exclusions e
  where e.group_id = p_group_id
    and e.user_a = least(p_user_1, p_user_2)
    and e.user_b = greatest(p_user_1, p_user_2);
end;
$$;

create function private.can_give(p_group_id uuid, p_giver uuid, p_receiver uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_giver <> p_receiver and not exists (
    select 1 from public.exclusions e
    where e.group_id = p_group_id
      and e.user_a = least(p_giver, p_receiver)
      and e.user_b = greatest(p_giver, p_receiver)
  );
$$;

-- Kesin çözüm: iki parçalı eşleştirme (artırıcı yol). Geçerli bir dağılım varsa mutlaka
-- bulur, yoksa null döner. Dönen dizinin i. elemanı, p_givers[i]'nin alıcısıdır.
create function private.find_matching(p_group_id uuid, p_givers uuid[])
returns uuid[]
language plpgsql
stable
set search_path = ''
as $$
declare
  n constant int := cardinality(p_givers);
  v_receivers uuid[];
  v_allowed boolean[];                        -- (veren - 1) * n + alan
  v_receiver_of int[] := array_fill(0, array[n]);
  v_giver_of int[] := array_fill(0, array[n]);
  v_reached_from int[];                       -- alıcıya hangi verenden ulaşıldı
  v_queue int[];
  v_head int;
  v_giver int;
  v_free int;
  v_next int;
begin
  select array_agg(u order by gen_random_uuid()) into v_receivers from unnest(p_givers) u;

  select array_agg(private.can_give(p_group_id, g.id, r.id) order by g.i, r.i) into v_allowed
  from unnest(p_givers) with ordinality g(id, i)
  cross join unnest(v_receivers) with ordinality r(id, i);

  for s in 1..n loop
    v_reached_from := array_fill(0, array[n]);
    v_queue := array[s];
    v_head := 1;
    v_free := 0;

    while v_free = 0 and v_head <= cardinality(v_queue) loop
      v_giver := v_queue[v_head];
      v_head := v_head + 1;
      for r in 1..n loop
        if v_allowed[(v_giver - 1) * n + r] and v_reached_from[r] = 0 then
          v_reached_from[r] := v_giver;
          if v_giver_of[r] = 0 then
            v_free := r;
            exit;
          end if;
          v_queue := v_queue || v_giver_of[r];
        end if;
      end loop;
    end loop;

    if v_free = 0 then
      return null;
    end if;

    -- Boş alıcıdan geriye giderek yol üzerindeki eşleşmeleri kaydır.
    while v_free <> 0 loop
      v_giver := v_reached_from[v_free];
      v_next := v_receiver_of[v_giver];
      v_receiver_of[v_giver] := v_free;
      v_giver_of[v_free] := v_giver;
      v_free := v_next;
    end loop;
  end loop;

  return (select array_agg(v_receivers[x.r] order by x.i)
          from unnest(v_receiver_of) with ordinality x(r, i));
end;
$$;

create function public.draw_names(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_givers uuid[];
  v_receivers uuid[];
  v_valid boolean := false;
begin
  -- Eş zamanlı ikinci istek burada bekler, sonra ALREADY_DRAWN alır.
  perform private.lock_lobby_as_owner(p_group_id);

  -- random() tahmin edilebilir; gen_random_uuid() kriptografik rastgelelik kullanır.
  select array_agg(m.user_id order by gen_random_uuid()) into v_givers
  from public.group_members m where m.group_id = p_group_id;

  if cardinality(v_givers) < 3 then
    raise exception 'NOT_ENOUGH_MEMBERS';
  end if;

  -- Önce karıştır ve geçerliyse kabul et: bütün geçerli dağılımlar eşit olasılıklıdır.
  for i in 1..100 loop
    select array_agg(u order by gen_random_uuid()) into v_receivers from unnest(v_givers) u;
    select bool_and(private.can_give(p_group_id, t.giver, t.receiver)) into v_valid
    from unnest(v_givers, v_receivers) t(giver, receiver);
    exit when v_valid;
  end loop;

  -- Çok sayıda yasak varsa şansa bırakma: varsa bul, yoksa imkansız olduğunu kesin söyle.
  if not v_valid then
    v_receivers := private.find_matching(p_group_id, v_givers);
    if v_receivers is null then
      raise exception 'DRAW_IMPOSSIBLE';
    end if;
  end if;

  insert into public.assignments (group_id, giver_id, receiver_id)
  select p_group_id, t.giver, t.receiver
  from unnest(v_givers, v_receivers) t(giver, receiver);

  update public.groups set status = 'drawn', drawn_at = now() where id = p_group_id;
end;
$$;

create function public.get_my_assignment(p_group_id uuid)
returns table (receiver_id uuid, receiver_name text, wanted text[], unwanted text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_group_id) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  select a.receiver_id, m.display_name,
    array(select w.item from public.wishlists w
          where w.group_id = a.group_id and w.user_id = a.receiver_id and w.kind = 'wanted'
          order by w.created_at, w.id),
    array(select w.item from public.wishlists w
          where w.group_id = a.group_id and w.user_id = a.receiver_id and w.kind = 'unwanted'
          order by w.created_at, w.id)
  from public.assignments a
  join public.group_members m on m.group_id = a.group_id and m.user_id = a.receiver_id
  where a.group_id = p_group_id and a.giver_id = auth.uid();

  if not found then
    raise exception 'NOT_DRAWN';
  end if;
end;
$$;

grant execute on function public.add_exclusion(uuid, uuid, uuid) to authenticated;
grant execute on function public.remove_exclusion(uuid, uuid, uuid) to authenticated;
grant execute on function public.draw_names(uuid) to authenticated;
grant execute on function public.get_my_assignment(uuid) to authenticated;
