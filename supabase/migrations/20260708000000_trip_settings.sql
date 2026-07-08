-- Trip dates and home base are user-editable settings instead of being
-- hardcoded in the app. (Already applied to the live project as
-- "trip_settings"; kept here idempotently for fresh setups.)

alter table settings
  add column if not exists trip_start date,
  add column if not exists trip_end date,
  add column if not exists based_in text;
