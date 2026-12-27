-- K11: Çekilişten sonra hediye tarihi yalnızca ileri alınabilir. Aksi halde grup sahibi
-- tarihi geçmişe çekip start_guessing_phase'in tarih kontrolünü aşar ve eşleşmeleri erken açar.
--
-- RLS politikası eski değeri yeni değerle karşılaştıramadığı için tetikleyici kullanılır.
-- Tetikleyici satır kilitlendikten sonra çalışır; aynı anda yapılan çekilişin durumunu görür.
create function private.gift_date_only_forward()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'lobby' and new.gift_at < old.gift_at then
    raise exception 'GIFT_DATE_ONLY_FORWARD';
  end if;
  return new;
end;
$$;

-- Yalnızca istemciden gelen değişiklikler sınırlanır; proje yöneticisi hatalı tarihi düzeltebilir.
create trigger gift_date_only_forward
before update of gift_at on public.groups
for each row
when (current_user in ('anon', 'authenticated'))
execute function private.gift_date_only_forward();
