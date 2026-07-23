-- Chatbot configurations + page assignments.
-- Each page can be linked to exactly one chatbot.

create extension if not exists pgcrypto;

create table if not exists public.chatbots (
  id            uuid primary key default gen_random_uuid(),
  owner_id     uuid references auth.users(id) on delete set null,
  name          text not null,
  description   text,
  system_prompt text,
  language      text not null default 'fr',
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists chatbots_owner_idx on public.chatbots(owner_id);
create index if not exists chatbots_active_idx on public.chatbots(is_active);

-- Link existing pages table to a chatbot (nullable: a page can be unassigned).
alter table public.pages
  add column if not exists chatbot_id uuid references public.chatbots(id) on delete set null;

create index if not exists pages_chatbot_idx on public.pages(chatbot_id);

-- RLS: chatbot rows are owned by their creator; managers see their own.
alter table public.chatbots enable row level security;

drop policy if exists chatbots_select on public.chatbots;
create policy chatbots_select on public.chatbots
  for select
  using (
    auth.uid() = owner_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin','manager')
    )
  );

drop policy if exists chatbots_insert on public.chatbots;
create policy chatbots_insert on public.chatbots
  for insert
  with check (auth.uid() = owner_id);

drop policy if exists chatbots_update on public.chatbots;
create policy chatbots_update on public.chatbots
  for update
  using (
    auth.uid() = owner_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists chatbots_delete on public.chatbots;
create policy chatbots_delete on public.chatbots
  for delete
  using (
    auth.uid() = owner_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists chatbots_touch on public.chatbots;
create trigger chatbots_touch
  before update on public.chatbots
  for each row execute function public.touch_updated_at();
