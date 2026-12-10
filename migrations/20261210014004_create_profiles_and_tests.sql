-- Profiles and Tests, one Account each (docs/adr/0003-adopt-amplify-gen3-backend.md).
-- Supersedes the former db/schema.sql, which was pasted into the Supabase SQL editor.

create type public.sex_type as enum ('M', 'F');

create table public.profiles (
  user_id    text primary key default auth.uid() references auth."user"(id) on delete cascade,
  name       text not null,
  sex        public.sex_type not null,
  dob        date not null check (dob <= current_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tests (
  id           bigint generated always as identity primary key,
  user_id      text not null default auth.uid() references auth."user"(id) on delete cascade,
  date         date not null,
  pullup_reps  integer not null default 0,
  pullup_ver   text not null default 'c' check (pullup_ver in ('c', 'n', 'l', 'm')),
  pushup_reps  integer not null default 0,
  pushup_ver   text not null default 'c' check (pushup_ver in ('c', 'm', 'r')),
  squat_reps   integer not null default 0,
  squat_ver    text not null default 'c' check (squat_ver in ('c')),
  vup_reps     integer not null default 0,
  vup_ver      text not null default 'c' check (vup_ver in ('c', 'm')),
  burpee_reps  integer not null default 0,
  burpee_ver   text not null default 'c' check (burpee_ver in ('c', 'sf')),
  cooper_reps  numeric not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, date)
);

create index tests_user_id_idx on public.tests (user_id);
create index tests_date_idx on public.tests (date);

-- Keep updated_at honest on every row modification.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace trigger tests_set_updated_at
  before update on public.tests
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.tests enable row level security;

-- Owner-only access, one policy per operation: RLS denies everything else.
create policy "profiles_select_own" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "tests_select_own" on public.tests for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "tests_insert_own" on public.tests for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "tests_update_own" on public.tests for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "tests_delete_own" on public.tests for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.tests to authenticated;
