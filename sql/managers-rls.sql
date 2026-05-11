-- =============================================================
-- Managers can see and manage their own agents only.
-- Idempotent. Run in Supabase SQL Editor.
-- =============================================================

-- Helper: current user is admin OR manager
create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role in ('admin','manager')
  );
$$;

grant execute on function public.is_manager() to authenticated, anon, service_role;

-- Helper: page_ids assigned to the current user
create or replace function public.my_page_ids()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(page_ids, '{}'::text[]) from public.profiles where id = auth.uid();
$$;

grant execute on function public.my_page_ids() to authenticated, anon, service_role;

-- Replace the SELECT policy:
--   • self always
--   • admin: all profiles
--   • manager: agents that share at least one of the manager's pages
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select
  on public.profiles for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or (
      public.is_manager()
      and role = 'agent'
      and page_ids && public.my_page_ids()
    )
  );

-- Managers can update agent rows that share one of their pages.
-- They can only keep role='agent' and only assign their own pages.
drop policy if exists profiles_manager_update_agent on public.profiles;
create policy profiles_manager_update_agent
  on public.profiles for update
  to authenticated
  using (
    public.is_manager()
    and role = 'agent'
    and page_ids && public.my_page_ids()
  )
  with check (
    role = 'agent'
    and page_ids <@ public.my_page_ids()
  );

-- Show the result so you can verify
select policyname, cmd
  from pg_policies
 where schemaname = 'public' and tablename = 'profiles'
 order by policyname;
