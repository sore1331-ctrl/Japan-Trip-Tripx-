# Japan Trip Shopper 🇯🇵

Personal shopping companion for the Japan trip (13–27 September 2026, based in
Chiba, shopping days 14–16 September). Tracks a shortlist of things to buy
(whisky, sake, watches, retro gaming), the Tokyo stores to find them in, a GBP
budget, live JPY→GBP conversion, and a tourist tax-free calculator.

Built with Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres)
and Leaflet + OpenStreetMap. Mobile-first — designed to be used on a phone
while walking around Tokyo.

## Pages

| Tab | What it does |
| --- | --- |
| **Shortlist** | Items to buy with category, target price (JPY + GBP), priority, stores, status and notes. Filter by category/status, group, and export as markdown. |
| **Stores** | Store directory with an OpenStreetMap map. Pre-seeded with Yodobashi (Akihabara), Bic Camera (Yurakucho), Komehyo (Shinjuku) and Nakano Broadway. Tap a store to see the items tagged to it; add your own stores (pick locations by tapping the map). |
| **Budget** | Overall GBP budget, spend progress bar, per-category breakdown, and a manual exchange-rate override. |
| **Tax-free** | 10% consumption-tax calculator with the tourist tax-free rules. Rules/rates are config constants at the top of `app/tax-free/page.tsx` — verify them before the trip. |
| **Plan** | Notes for each free shopping day (14–16 September). |

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (or reuse an
   existing one — the tables don't clash with common names).
2. Open **SQL Editor** in the dashboard and run
   [`supabase/migrations/20260707000000_init.sql`](supabase/migrations/20260707000000_init.sql).
   This creates the `stores`, `items`, `item_stores` and `settings` tables and
   seeds the four Tokyo stores.
3. Copy the project URL and anon/publishable key from
   **Project Settings → API** into `.env.local`.

> **Security note:** the migration enables RLS with permissive policies so the
> anon key has full access — fine for a personal app, but anyone with your anon
> key could read/write these four tables. To lock it down, drop the
> `"anon full access"` policies and set `SUPABASE_SERVICE_ROLE_KEY` instead;
> the app automatically prefers the service role key. All database access goes
> through server route handlers, so no key is ever shipped to the browser.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | ✅ | Supabase project URL |
| `SUPABASE_ANON_KEY` | ✅ | Anon/publishable API key (used server-side only) |
| `SUPABASE_SERVICE_ROLE_KEY` | optional | Used instead of the anon key if set; needed if you tighten RLS |

Exchange rates come from the free [Frankfurter](https://frankfurter.dev) API
(ECB reference rates) — no key needed. The serverless fetch is cached for an
hour. If the API is down, the app falls back to any manual rate you've locked
on the Budget tab, then to a hard-coded fallback.

## Deploying to Vercel

1. Push this folder to a Git repo (GitHub/GitLab/Bitbucket).
2. In [Vercel](https://vercel.com), **Add New → Project** and import the repo.
   Framework preset: Next.js (auto-detected). No build settings to change.
3. Add the environment variables from the table above under
   **Settings → Environment Variables** (or during import).
4. Deploy. Open the URL on your phone and **Add to Home Screen** for an
   app-like experience.

## Notes

- Prices are stored in JPY (integers); GBP equivalents are computed at display
  time using the live/locked rate, so historical purchases re-value if the
  rate moves. Lock a rate on the Budget tab if you want stable numbers.
- Tax-free rules change: Japan has announced a refund-style system from
  1 November 2026 (after this trip). Verify current rules before flying —
  constants live at the top of `app/tax-free/page.tsx`.
