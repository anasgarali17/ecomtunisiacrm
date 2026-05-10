-- =============================================================
-- Vario CRM — multi-page inventory migration
-- Run AFTER products-setup.sql.
-- Adds page scoping so each connected Facebook Page has its own catalog.
-- Idempotent: safe to re-run.
-- =============================================================

-- 1. Column
alter table public.products
  add column if not exists page_id text references public.pages(id) on delete cascade;

create index if not exists products_page_id_idx on public.products (page_id);

-- 2. ref_code is unique PER PAGE (two pages can both have an "APRO2" SKU).
--    Drop the old global unique constraint from products-setup.sql and recreate it scoped.
--    Note: dropping the constraint also drops its backing index automatically.
alter table public.products
  drop constraint if exists products_ref_code_key;

create unique index if not exists products_page_ref_code_key
  on public.products (page_id, ref_code) where ref_code is not null;
