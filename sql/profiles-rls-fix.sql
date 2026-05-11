-- =============================================================
-- profiles RLS — diagnostic + idempotent fix
-- Run in Supabase SQL Editor. Safe to re-run.
-- =============================================================

-- 1. DIAGNOSTIC: confirm the admin profile is correct
select id, email, role
  from public.profiles
 where email = 'anas.nannous2@gmail.com';
-- Expected: 1 row, role = 'admin'.  If role is not 'admin', run:
--   update public.profiles set role = 'admin' where email = 'anas.nannous2@gmail.com';

-- 2. (Re)install the is_admin() helper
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

-- 3. Grant execute on the helper to the authenticated role (Supabase JWT users)
grant execute on function public.is_admin() to authenticated, anon, service_role;

-- 4. Make sure RLS is on
alter table public.profiles enable row level security;

-- 5. Drop and recreate every profiles policy from scratch
drop policy if exists profiles_self_select       on public.profiles;
drop policy if exists profiles_admin_update      on public.profiles;
drop policy if exists profiles_admin_insert      on public.profiles;
drop policy if exists profiles_admin_delete      on public.profiles;
drop policy if exists profiles_self_update_name  on public.profiles;

create policy profiles_self_select
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_admin_update
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy profiles_admin_insert
  on public.profiles for insert
  to authenticated
  with check (public.is_admin());

create policy profiles_admin_delete
  on public.profiles for delete
  to authenticated
  using (public.is_admin());

-- Self-update: non-admins can edit only their own full_name (role + page_ids must stay the same)
create policy profiles_self_update_name
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and page_ids = (select p.page_ids from public.profiles p where p.id = auth.uid())
  );

-- 6. Make sure the table is exposed to the API roles
grant select, insert, update, delete on public.profiles to authenticated;

-- 7. VERIFICATION: list policies that now exist on profiles
select policyname, cmd, roles
  from pg_policies
 where schemaname = 'public' and tablename = 'profiles'
 order by policyname;
-- Expected: 5 rows (admin_delete, admin_insert, admin_update, self_select, self_update_name)

-- 8. VERIFICATION: confirm is_admin() returns TRUE for the admin
-- IMPORTANT: this query will return false when run as the postgres role
-- in SQL Editor — auth.uid() is null there.
-- To verify properly, run it from the app (or from the Supabase REST
-- endpoint while authenticated as the admin user).
select public.is_admin() as is_admin_from_editor;
