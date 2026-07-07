# Japan Trip Companion 🇯🇵

Personal trip companion for Japan (13–27 September 2026, based in Chiba).
Tracks a wishlist of everything to buy / see / do / eat, the places to do it
at (on a map), a GBP budget with expense logging, live JPY→GBP conversion, a
tourist tax-free calculator, and a day-by-day itinerary.

Built with Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres)
and Leaflet + OpenStreetMap. Mobile-first, but uses the full width on desktop.

## Pages

| Tab | What it does |
| --- | --- |
| **Wishlist** | Anything you want to buy, visit, do or eat. Custom colour-coded categories (manage them via the ⚙ Edit chip), estimated price (JPY + GBP), must-do priority, linked places, Want/Done/Skipped status. Marking Done asks what you spent (leave empty for free things). Filter, group, and export as markdown. |
| **Places** | Shops *and* sights with an OpenStreetMap map. Pre-seeded with Yodobashi (Akihabara), Bic Camera (Yurakucho), Komehyo (Shinjuku) and Nakano Broadway. Each place shows the wishlist entries tagged to it and the itinerary days it's attached to. Add your own — pick locations by tapping the map. |
| **Budget** | Overall GBP budget and progress bar. Counts wishlist entries marked Done **plus** standalone logged expenses (meals, trains, tickets…), with a per-category breakdown across both. Manual exchange-rate override lives here too. |
| **Tax-free** | 10% consumption-tax calculator with the tourist tax-free rules. Rules/rates are config constants at the top of `app/tax-free/page.tsx` — verify them before the trip. |
| **Itinerary** | Add any date, mark it free or planned, write notes, and attach places to the day. |

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (or reuse one).
2. Open **SQL Editor** in the dashboard and run the migrations in
   [`supabase/migrations/`](supabase/migrations) **in filename order**
   (`…_init.sql` first, then `…_trip_companion.sql`).
3. Copy the project URL and anon/publishable key from
   **Project Settings → API** into `.env.local`.

> **Security note:** RLS is enabled with permissive policies so the anon key
> has full access — fine for a personal app, but anyone with your anon key
> could read/write these tables. To lock it down, drop the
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

1. Push to a Git repo and import it in [Vercel](https://vercel.com)
   (framework preset: Next.js, auto-detected).
2. Add the environment variables from the table above under
   **Settings → Environment Variables**, enabled for Production.
3. Deploy. Every later push to `main` redeploys automatically.
4. Open the URL on your phone and **Add to Home Screen** for an app-like
   experience.

## Notes

- Prices are stored in JPY (integers); GBP equivalents are computed at display
  time using the live/locked rate, so historical spends re-value if the rate
  moves. Lock a rate on the Budget tab if you want stable numbers.
- Deleting a category that's still used by wishlist entries or expenses is
  blocked — reassign them first.
- Tax-free rules change: Japan has announced a refund-style system from
  1 November 2026 (after this trip). Verify current rules before flying —
  constants live at the top of `app/tax-free/page.tsx`.
