-- Japan Trip Shopping Companion — initial schema + seed data
-- Run this in the Supabase dashboard (SQL Editor) or via the Supabase CLI.

-- ============================================================
-- Tables
-- ============================================================

create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area text,
  categories text[] not null default '{}',
  hours_text text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Whisky', 'Sake', 'Watches', 'Retro Gaming')),
  target_price_jpy integer check (target_price_jpy >= 0),
  priority text not null default 'nice-to-have' check (priority in ('must-have', 'nice-to-have')),
  status text not null default 'want' check (status in ('want', 'bought', 'skipped')),
  notes text,
  actual_price_jpy integer check (actual_price_jpy >= 0),
  created_at timestamptz not null default now()
);

create table if not exists item_stores (
  item_id uuid not null references items (id) on delete cascade,
  store_id uuid not null references stores (id) on delete cascade,
  primary key (item_id, store_id)
);

-- Single-row settings table (id is always 1)
create table if not exists settings (
  id integer primary key default 1 check (id = 1),
  budget_gbp numeric check (budget_gbp >= 0),
  manual_fx_rate numeric check (manual_fx_rate > 0), -- GBP per 1 JPY; null = use live rate
  day_plans jsonb not null default '{}'::jsonb       -- keyed by ISO date, e.g. {"2026-09-14": "..."}
);

insert into settings (id) values (1) on conflict (id) do nothing;

-- ============================================================
-- Row Level Security
-- This is a personal single-user app with no auth: all database
-- access goes through the app's server route handlers. RLS is
-- enabled with permissive policies so the anon key works. If you
-- want to lock it down, drop these policies and set
-- SUPABASE_SERVICE_ROLE_KEY in the app's environment instead.
-- ============================================================

alter table stores enable row level security;
alter table items enable row level security;
alter table item_stores enable row level security;
alter table settings enable row level security;

create policy "anon full access" on stores for all using (true) with check (true);
create policy "anon full access" on items for all using (true) with check (true);
create policy "anon full access" on item_stores for all using (true) with check (true);
create policy "anon full access" on settings for all using (true) with check (true);

-- ============================================================
-- Seed stores (Tokyo)
-- ============================================================

insert into stores (name, area, categories, hours_text, latitude, longitude) values
  ('Yodobashi Camera (Akihabara)', 'Akihabara', '{Electronics,Watches,Whisky}',
   'Daily 9:30-22:00', 35.698683, 139.774219),
  ('Bic Camera (Yurakucho)', 'Yurakucho / Ginza', '{Electronics,Watches,Whisky,Sake}',
   'Daily 10:00-21:00', 35.674930, 139.763107),
  ('Komehyo (Shinjuku)', 'Shinjuku', '{Watches,Luxury}',
   'Daily 11:00-20:00', 35.690569, 139.704475),
  ('Nakano Broadway', 'Nakano', '{Retro Gaming,Watches,Collectibles}',
   'Most shops ~12:00-20:00 (many closed Wed); hours vary by shop', 35.708898, 139.665420);
