-- K02: Ortak veri modeli. Bu dosyada istemciye hiçbir yetki verilmez;
-- her modül kendi migration'ında yalnızca ihtiyacı olanı açar.

-- Supabase, public şemasındaki yeni nesneleri varsayılan olarak anon ve
-- authenticated rollerine açar. Unutulan bir yetki sızıntı olmasın diye kapatıyoruz.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- API'ye açık olmayan yardımcı fonksiyonlar için.
create schema private;

create type public.group_status as enum ('lobby', 'drawn', 'guessing', 'revealed');
create type public.wishlist_kind as enum ('wanted', 'unwanted');
create type public.gift_state as enum ('not_selected', 'selected', 'bought', 'wrapped');

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  owner_id uuid not null references auth.users (id) on delete restrict,
  -- 122 bit rastgelelik: tahmin edilemez.
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  budget numeric(10, 2) check (budget >= 0),
  gift_at timestamptz not null,
  status public.group_status not null default 'lobby',
  drawn_at timestamptz,
  created_at timestamptz not null default now()
);
create index groups_owner_id_idx on public.groups (owner_id);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_id_idx on public.group_members (user_id);

create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  kind public.wishlist_kind not null,
  item text not null check (char_length(btrim(item)) between 1 and 200),
  created_at timestamptz not null default now(),
  foreign key (group_id, user_id) references public.group_members (group_id, user_id) on delete cascade
);
create index wishlists_member_idx on public.wishlists (group_id, user_id);

-- Yasak iki yönlüdür. user_a < user_b kuralı aynı çiftin ters sırayla ikinci kez girilmesini önler.
create table public.exclusions (
  group_id uuid not null,
  user_a uuid not null,
  user_b uuid not null,
  created_at timestamptz not null default now(),
  primary key (group_id, user_a, user_b),
  check (user_a < user_b),
  foreign key (group_id, user_a) references public.group_members (group_id, user_id) on delete cascade,
  foreign key (group_id, user_b) references public.group_members (group_id, user_id) on delete cascade
);
create index exclusions_user_b_idx on public.exclusions (group_id, user_b);

create table public.assignments (
  group_id uuid not null,
  giver_id uuid not null,
  receiver_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (group_id, giver_id),
  unique (group_id, receiver_id),
  check (giver_id <> receiver_id),
  foreign key (group_id, giver_id) references public.group_members (group_id, user_id) on delete cascade,
  foreign key (group_id, receiver_id) references public.group_members (group_id, user_id) on delete cascade
);

-- K07. Alıcı burada tutulmaz, assignments üzerinden bulunur; böylece
-- kendi alıcısı dışında birine soru kaydetmek yapısal olarak mümkün değildir.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  giver_id uuid not null,
  question text not null check (char_length(btrim(question)) between 1 and 500),
  answer text check (char_length(btrim(answer)) between 1 and 500),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check ((answer is null) = (answered_at is null)),
  foreign key (group_id, giver_id) references public.assignments (group_id, giver_id) on delete cascade
);
create index messages_giver_idx on public.messages (group_id, giver_id);

-- K08. Satırın olmaması 'not_selected' demektir.
create table public.gift_status (
  group_id uuid not null,
  giver_id uuid not null,
  state public.gift_state not null default 'not_selected',
  updated_at timestamptz not null default now(),
  primary key (group_id, giver_id),
  foreign key (group_id, giver_id) references public.assignments (group_id, giver_id) on delete cascade
);

-- K09. guessed_giver_id: "bana hediyeyi bu kişi aldı" tahmini. Kişi başına tek kayıt.
create table public.guesses (
  group_id uuid not null,
  guesser_id uuid not null,
  guessed_giver_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (group_id, guesser_id),
  check (guesser_id <> guessed_giver_id),
  foreign key (group_id, guesser_id) references public.group_members (group_id, user_id) on delete cascade,
  foreign key (group_id, guessed_giver_id) references public.group_members (group_id, user_id) on delete cascade
);
create index guesses_guessed_idx on public.guesses (group_id, guessed_giver_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.wishlists enable row level security;
alter table public.exclusions enable row level security;
alter table public.assignments enable row level security;
alter table public.messages enable row level security;
alter table public.gift_status enable row level security;
alter table public.guesses enable row level security;

-- Çekilişten sonra üye listesi donar. Grup satırının kilitlenmesi, çekilişle aynı
-- anda gelen katılma isteğinin eşleşmesiz bir üye bırakmasını engeller.
create function private.lock_members_after_draw()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.group_status;
begin
  select g.status into v_status
  from public.groups g
  where g.id = coalesce(new.group_id, old.group_id)
  for share;

  -- Grup siliniyorsa satır artık yoktur; üyelerin silinmesine izin verilir.
  if found and v_status <> 'lobby' then
    raise exception 'GROUP_LOCKED';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger lock_members_after_draw
before insert or delete on public.group_members
for each row execute function private.lock_members_after_draw();
