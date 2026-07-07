export const CATEGORIES = ["Whisky", "Sake", "Watches", "Retro Gaming"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Priority = "must-have" | "nice-to-have";
export type Status = "want" | "bought" | "skipped";

export interface Store {
  id: string;
  name: string;
  area: string | null;
  categories: string[];
  hours_text: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

export interface Item {
  id: string;
  name: string;
  category: Category;
  target_price_jpy: number | null;
  priority: Priority;
  status: Status;
  notes: string | null;
  actual_price_jpy: number | null;
  store_ids: string[];
  created_at: string;
}

export interface Settings {
  id: number;
  budget_gbp: number | null;
  manual_fx_rate: number | null; // GBP per 1 JPY
  day_plans: Record<string, string>;
}

export interface Fx {
  rate: number; // GBP per 1 JPY (manual override if set, else live)
  liveRate: number | null;
  isManual: boolean;
  date: string | null; // date of the live rate, from the FX API
}
