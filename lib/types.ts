export type Priority = "must-have" | "nice-to-have";
export type Status = "want" | "done" | "skipped";
export type DayType = "free" | "planned";

export interface Category {
  id: string;
  name: string;
  color: string; // palette key (see CATEGORY_COLORS in lib/ui.ts) or a hex colour
  position: number;
}

export interface Place {
  id: string;
  name: string;
  area: string | null;
  categories: string[]; // free-text tags
  hours_text: string | null;
  latitude: number | null;
  longitude: number | null;
  photo_url: string | null;
  created_at: string;
}

export interface Item {
  id: string;
  name: string;
  category_id: string;
  target_price_jpy: number | null;
  priority: Priority;
  status: Status;
  notes: string | null;
  actual_price_jpy: number | null;
  place_ids: string[];
  created_at: string;
}

export interface ItineraryDay {
  id: string;
  date: string; // ISO date
  day_type: DayType;
  notes: string | null;
  place_ids: string[];
}

export interface Expense {
  id: string;
  name: string;
  amount_jpy: number;
  category_id: string | null;
  spent_on: string; // ISO date
  notes: string | null;
}

export interface Member {
  id: string;
  trip_id: string;
  name: string;
  user_id?: string | null; // linked account, null for guests
}

export interface Trip {
  id: string;
  name: string;
  join_code: string; // share this to travel together
  budget_gbp: number | null;
  manual_fx_rate: number | null; // GBP per 1 JPY
  trip_start: string | null; // ISO date
  trip_end: string | null; // ISO date
  based_in: string | null; // where you're staying, e.g. a city or hotel area
  cover_url: string | null; // trip cover photo shown on the itinerary
  members?: Member[];
}

export interface Fx {
  rate: number; // GBP per 1 JPY (manual override if set, else live)
  liveRate: number | null;
  isManual: boolean;
  date: string | null;
}
