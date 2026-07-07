-- Trip companion restructure:
--  * custom categories table (user-managed, colour-coded)
--  * items generalised (buy/visit/do/eat) — status 'bought' becomes 'done'
--  * stores renamed to places (shops + sights)
--  * proper itinerary (days with free/planned flag + attached places)
--  * standalone expenses for the budget
-- Preserves all existing data.

-- ============================================================
-- Categories (user-managed)
-- ============================================================

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default 'zinc',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

insert into categories (name, color, position) values
  ('Whisky', 'amber', 0),
  ('Sake', 'sky', 1),
  ('Watches', 'violet', 2),
  ('Retro Gaming', 'emerald', 3),
  ('Sightseeing', 'rose', 4),
  ('Food & Drink', 'orange', 5)
on conflict (name) do nothing;

-- ============================================================
-- Items: text category -> FK, 'bought' -> 'done'
-- ============================================================

alter table items add column if not exists category_id uuid references categories (id);
update items set category_id = c.id from categories c where c.name = items.category;
alter table items alter column category_id set not null;
alter table items drop column category;

alter table items drop constraint items_status_check;
update items set status = 'done' where status = 'bought';
alter table items
  add constraint items_status_check check (status in ('want', 'done', 'skipped'));

-- ============================================================
-- Stores -> Places
-- ============================================================

alter table stores rename to places;
alter table item_stores rename to item_places;
alter table item_places rename column store_id to place_id;

-- ============================================================
-- Itinerary
-- ============================================================

create table if not exists itinerary_days (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  day_type text not null default 'free' check (day_type in ('free', 'planned')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists day_places (
  day_id uuid not null references itinerary_days (id) on delete cascade,
  place_id uuid not null references places (id) on delete cascade,
  position integer not null default 0,
  primary key (day_id, place_id)
);

-- Migrate the old free-text day plans (settings.day_plans jsonb) into rows
insert into itinerary_days (date, notes)
select key::date, value
from settings, jsonb_each_text(day_plans)
where id = 1 and value <> ''
on conflict (date) do nothing;

alter table settings drop column day_plans;

-- ============================================================
-- Expenses (standalone spends: meals, transport, tickets…)
-- ============================================================

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount_jpy integer not null check (amount_jpy >= 0),
  category_id uuid references categories (id),
  spent_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- RLS for the new tables (same personal-app policy as before)
-- ============================================================

alter table categories enable row level security;
alter table itinerary_days enable row level security;
alter table day_places enable row level security;
alter table expenses enable row level security;

create policy "anon full access" on categories for all using (true) with check (true);
create policy "anon full access" on itinerary_days for all using (true) with check (true);
create policy "anon full access" on day_places for all using (true) with check (true);
create policy "anon full access" on expenses for all using (true) with check (true);
