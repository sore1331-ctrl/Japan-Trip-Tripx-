-- Multiple trips + travellers. A trip is shared by a 6-character join
-- code; everyone who joins becomes a member and works on the same
-- wishlist, places, itinerary and budget. The old single-row settings
-- move onto the trip itself.

create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text not null unique,
  trip_start date,
  trip_end date,
  based_in text,
  cover_url text,
  budget_gbp numeric check (budget_gbp >= 0),
  manual_fx_rate numeric check (manual_fx_rate > 0),
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (trip_id, name)
);

-- Migrate the single-trip settings into a first trip (no-op on fresh DBs
-- without a settings row, and on reruns)
insert into trips (name, join_code, trip_start, trip_end, based_in, cover_url, budget_gbp, manual_fx_rate)
select 'Japan Trip', upper(substr(md5(random()::text), 1, 6)),
       trip_start, trip_end, based_in, cover_url, budget_gbp, manual_fx_rate
from settings
where id = 1 and not exists (select 1 from trips);

-- Attach all existing data to that trip
alter table categories add column if not exists trip_id uuid references trips (id) on delete cascade;
alter table items add column if not exists trip_id uuid references trips (id) on delete cascade;
alter table places add column if not exists trip_id uuid references trips (id) on delete cascade;
alter table itinerary_days add column if not exists trip_id uuid references trips (id) on delete cascade;
alter table expenses add column if not exists trip_id uuid references trips (id) on delete cascade;

update categories set trip_id = (select id from trips order by created_at limit 1) where trip_id is null;
update items set trip_id = (select id from trips order by created_at limit 1) where trip_id is null;
update places set trip_id = (select id from trips order by created_at limit 1) where trip_id is null;
update itinerary_days set trip_id = (select id from trips order by created_at limit 1) where trip_id is null;
update expenses set trip_id = (select id from trips order by created_at limit 1) where trip_id is null;

alter table categories alter column trip_id set not null;
alter table items alter column trip_id set not null;
alter table places alter column trip_id set not null;
alter table itinerary_days alter column trip_id set not null;
alter table expenses alter column trip_id set not null;

-- Uniqueness is now per trip, not global
alter table categories drop constraint if exists categories_name_key;
alter table categories add constraint categories_trip_name_key unique (trip_id, name);
alter table itinerary_days drop constraint if exists itinerary_days_date_key;
alter table itinerary_days add constraint itinerary_days_trip_date_key unique (trip_id, date);

-- Same permissive personal-app RLS as everything else
alter table trips enable row level security;
alter table members enable row level security;
create policy "anon full access" on trips for all using (true) with check (true);
create policy "anon full access" on members for all using (true) with check (true);
