-- =============================================================
-- profiles : per-user role + page access for the CRM
-- Run this once in Supabase SQL Editor.
-- =============================================================

-- 1. Table -----------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        text not null default 'agent'
              check (role in ('admin','manager','agent')),
  page_ids    text[] not null default '{}'::text[],
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

-- 2. Auto-create profile row on new signup --------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', null)
  )
  on conflict (id) do nothing;
  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. updated_at maintenance -----------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists profiles_touch_updated on public.profiles;
create trigger profiles_touch_updated
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 4. Backfill rows for users that signed up before this script
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', null)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- 5. Mirror role into auth.users.app_metadata so it reaches the JWT
-- (used by the sidebar AdminRoute guard).
create or replace function public.sync_role_to_app_metadata()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update auth.users
     set raw_app_meta_data =
         coalesce(raw_app_meta_data, '{}'::jsonb)
         || jsonb_build_object('role', new.role)
   where id = new.id;
  return new;
end
$$;

drop trigger if exists profiles_sync_role on public.profiles;
create trigger profiles_sync_role
  after insert or update of role on public.profiles
  for each row execute function public.sync_role_to_app_metadata();

-- 6. Promote your account ------------------------------------
update public.profiles
   set role = 'admin'
 where email = 'anas.nannous2@gmail.com';

-- 7. RLS ------------------------------------------------------
alter table public.profiles enable row level security;

-- Helper: is the current authenticated user an admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
  on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists profiles_admin_insert on public.profiles;
create policy profiles_admin_insert
  on public.profiles for insert
  with check (public.is_admin());

-- Self-update: allow a non-admin to update only their own full_name
drop policy if exists profiles_self_update_name on public.profiles;
create policy profiles_self_update_name
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select role from public.profiles where id = auth.uid())
    and page_ids = (select page_ids from public.profiles where id = auth.uid())
  );

-- 8. Realtime --------------------------------------------------
alter publication supabase_realtime add table public.profiles;
