-- Accounts: members can be linked to a Supabase Auth user. Guests
-- (name-only members, the pre-accounts behaviour) keep working; a guest
-- member is linked to an account when someone signs in with the same
-- name and joins the trip.

alter table members
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create unique index if not exists members_trip_user_key
  on members (trip_id, user_id)
  where user_id is not null;
