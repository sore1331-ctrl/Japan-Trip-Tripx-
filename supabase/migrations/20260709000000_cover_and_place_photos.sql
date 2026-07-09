-- Cover photo for the trip (shown on the itinerary header) and an
-- optional photo per place (auto-suggested from Wikipedia on add).

alter table places add column if not exists photo_url text;
alter table settings add column if not exists cover_url text;
