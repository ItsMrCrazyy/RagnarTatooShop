
-- Roles enum
create type public.app_role as enum ('owner', 'manager', 'tattoo_artist', 'bodyguard', 'admin');
create type public.payment_method as enum ('cash', 'card');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- User roles (separate table — never on profiles)
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

-- Security definer role check
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Helper: is manager or owner
create or replace function public.is_manager_or_owner(_user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role in ('owner', 'manager', 'admin')
  )
$$;

-- Global schedule (one row per day_of_week 0..6, 0=Sunday)
create table public.global_schedule (
  day_of_week smallint primary key check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  closed boolean not null default false
);
alter table public.global_schedule enable row level security;

-- Per-employee overrides
create table public.schedule_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  off boolean not null default false,
  unique (user_id, day_of_week)
);
alter table public.schedule_overrides enable row level security;

-- Shifts
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  minutes integer
);
alter table public.shifts enable row level security;
create index shifts_user_idx on public.shifts(user_id, clock_in desc);

-- Services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.services enable row level security;

-- Checks (customer transactions)
create table public.checks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references auth.users(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  custom_label text,
  customer_count integer not null default 1 check (customer_count > 0),
  amount numeric(10,2) not null check (amount >= 0),
  payment_method payment_method not null,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.checks enable row level security;
create index checks_artist_idx on public.checks(artist_id, created_at desc);
create index checks_created_idx on public.checks(created_at desc);

-- ======================
-- RLS Policies
-- ======================

-- profiles: everyone signed in can read; user can update own; insert via trigger
create policy "profiles readable by authenticated" on public.profiles
  for select to authenticated using (true);
create policy "users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id);
create policy "managers update any profile" on public.profiles
  for update to authenticated using (public.is_manager_or_owner(auth.uid()));

-- user_roles: users see own; managers see all; managers manage all
create policy "user sees own roles" on public.user_roles
  for select to authenticated using (auth.uid() = user_id);
create policy "managers see all roles" on public.user_roles
  for select to authenticated using (public.is_manager_or_owner(auth.uid()));
create policy "managers manage roles" on public.user_roles
  for all to authenticated
  using (public.is_manager_or_owner(auth.uid()))
  with check (public.is_manager_or_owner(auth.uid()));

-- global_schedule: read for all auth, write for managers
create policy "schedule readable" on public.global_schedule
  for select to authenticated using (true);
create policy "managers edit schedule" on public.global_schedule
  for all to authenticated
  using (public.is_manager_or_owner(auth.uid()))
  with check (public.is_manager_or_owner(auth.uid()));

-- schedule_overrides: user reads own, managers read all & write
create policy "user reads own override" on public.schedule_overrides
  for select to authenticated using (auth.uid() = user_id);
create policy "managers read overrides" on public.schedule_overrides
  for select to authenticated using (public.is_manager_or_owner(auth.uid()));
create policy "managers write overrides" on public.schedule_overrides
  for all to authenticated
  using (public.is_manager_or_owner(auth.uid()))
  with check (public.is_manager_or_owner(auth.uid()));

-- shifts: user CRUD own, managers read all
create policy "user reads own shifts" on public.shifts
  for select to authenticated using (auth.uid() = user_id);
create policy "managers read all shifts" on public.shifts
  for select to authenticated using (public.is_manager_or_owner(auth.uid()));
create policy "user inserts own shift" on public.shifts
  for insert to authenticated with check (auth.uid() = user_id);
create policy "user updates own shift" on public.shifts
  for update to authenticated using (auth.uid() = user_id);

-- services: read for all, write for managers
create policy "services readable" on public.services
  for select to authenticated using (true);
create policy "managers manage services" on public.services
  for all to authenticated
  using (public.is_manager_or_owner(auth.uid()))
  with check (public.is_manager_or_owner(auth.uid()));

-- checks: artist reads own, managers read all, artist inserts own
create policy "artist reads own checks" on public.checks
  for select to authenticated using (auth.uid() = artist_id);
create policy "managers read all checks" on public.checks
  for select to authenticated using (public.is_manager_or_owner(auth.uid()));
create policy "artist inserts own check" on public.checks
  for insert to authenticated with check (auth.uid() = artist_id);

-- ======================
-- Triggers
-- ======================

-- Auto-create profile on signup; first user becomes owner, others bodyguard
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  user_count int;
  display text;
begin
  display := coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1));
  insert into public.profiles (id, display_name) values (new.id, display);

  select count(*) into user_count from public.profiles;
  if user_count = 1 then
    insert into public.user_roles (user_id, role) values (new.id, 'owner');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'bodyguard');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Compute minutes when clock_out is set
create or replace function public.compute_shift_minutes()
returns trigger language plpgsql as $$
begin
  if new.clock_out is not null then
    new.minutes := greatest(0, extract(epoch from (new.clock_out - new.clock_in))::int / 60);
  end if;
  return new;
end;
$$;

create trigger shifts_minutes_trg
  before insert or update on public.shifts
  for each row execute function public.compute_shift_minutes();

-- Seed default global schedule (Mon-Sat 14:00-22:00, Sunday closed)
insert into public.global_schedule (day_of_week, open_time, close_time, closed) values
  (0, null, null, true),
  (1, '14:00', '22:00', false),
  (2, '14:00', '22:00', false),
  (3, '14:00', '22:00', false),
  (4, '14:00', '22:00', false),
  (5, '14:00', '22:00', false),
  (6, '14:00', '22:00', false);

-- Seed a few sample services
insert into public.services (name, price) values
  ('Small Tattoo', 500),
  ('Medium Tattoo', 1500),
  ('Neck Tattoo', 700),
  ('Full Sleeve', 5000),
  ('Back Piece', 8000);
