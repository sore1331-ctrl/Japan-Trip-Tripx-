"use client";

// ============================================================
// ⚠️ VERIFY THESE BEFORE THE TRIP (September 2026)
//
// Japan's tourist tax-free rules as of mid-2026:
//  - Consumption tax is 10% (8% reduced rate applies to some food/drink
//    taken away, but sake and whisky are taxed at the standard 10%).
//  - Tax-free shopping requires spending at least ¥5,000 (pre-tax) at a
//    single participating store on the same day. Passport required.
//  - Consumables (food, drink incl. alcohol, cosmetics) are capped at
//    ¥500,000 per store per day and must stay sealed until you leave Japan.
//  - NOTE: Japan has announced a switch to a refund-style system from
//    1 November 2026 (pay tax at the till, refund at the airport). The
//    trip (13–27 Sep 2026) is before that date, but double-check closer
//    to departure: https://www.mlit.go.jp / retailer notices.
// ============================================================
const CONSUMPTION_TAX_RATE = 0.1; // 10%
const TAX_FREE_MIN_SPEND_JPY = 5000; // minimum pre-tax spend per store per day
const CONSUMABLES_MAX_SPEND_JPY = 500_000; // consumables cap per store per day

import { useState } from "react";
import { useApi } from "@/lib/hooks";
import { formatGBP, formatJPY } from "@/lib/format";
import type { Fx } from "@/lib/types";

export default function TaxFreePage() {
  const { data: fx } = useApi<Fx>("/api/fx");
  const rate = fx?.rate ?? null;

  const [priceInput, setPriceInput] = useState("");
  const [includesTax, setIncludesTax] = useState(true);

  const entered = priceInput ? parseFloat(priceInput) : null;
  const valid = entered != null && !Number.isNaN(entered) && entered > 0;

  // Normalise to the pre-tax (tax-free) price
  const preTax = valid
    ? includesTax
      ? entered / (1 + CONSUMPTION_TAX_RATE)
      : entered
    : null;
  const taxAmount = preTax != null ? preTax * CONSUMPTION_TAX_RATE : null;
  const qualifies = preTax != null && preTax >= TAX_FREE_MIN_SPEND_JPY;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">Tax-free calculator</h1>
        <p className="text-xs text-stone-500">
          {Math.round(CONSUMPTION_TAX_RATE * 100)}% consumption tax · min spend{" "}
          {formatJPY(TAX_FREE_MIN_SPEND_JPY)}
        </p>
      </header>

      <section className="card space-y-4">
        <div>
          <label className="label" htmlFor="tax-price">Price (JPY)</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">
              ¥
            </span>
            <input
              id="tax-price"
              className="input pl-7 text-lg"
              type="number"
              min="0"
              inputMode="numeric"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="e.g. 33000"
              autoFocus
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setIncludesTax(true)}
            className={`chip flex-1 border ${
              includesTax
                ? "border-orange-400/70 bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:border-orange-400/40 dark:text-rose-300"
                : "border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
            }`}
          >
            Tax included (税込)
          </button>
          <button
            onClick={() => setIncludesTax(false)}
            className={`chip flex-1 border ${
              !includesTax
                ? "border-orange-400/70 bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:border-orange-400/40 dark:text-rose-300"
                : "border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
            }`}
          >
            Pre-tax (税抜)
          </button>
        </div>

        {preTax != null && taxAmount != null && (
          <div className="space-y-2 rounded-2xl bg-orange-50/60 p-3 dark:bg-orange-50/[0.05]">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-stone-500">Tax-free price</span>
              <span className="text-lg font-semibold tabular-nums">
                {formatJPY(preTax)}
                {rate != null && (
                  <span className="ml-1 text-sm font-normal text-stone-500">
                    ≈ {formatGBP(preTax * rate)}
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-stone-500">You save (10% tax)</span>
              <span className="font-medium tabular-nums text-green-600 dark:text-green-400">
                {formatJPY(taxAmount)}
                {rate != null && (
                  <span className="ml-1 text-sm font-normal">
                    ≈ {formatGBP(taxAmount * rate)}
                  </span>
                )}
              </span>
            </div>
            <div
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                qualifies
                  ? "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
              }`}
            >
              {qualifies
                ? `✓ Over the ${formatJPY(TAX_FREE_MIN_SPEND_JPY)} minimum — qualifies for tax-free`
                : `Below the ${formatJPY(TAX_FREE_MIN_SPEND_JPY)} pre-tax minimum — combine purchases at the same store on the same day to qualify`}
            </div>
          </div>
        )}
      </section>

      <section className="card space-y-2 text-sm text-stone-600 dark:text-stone-300">
        <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
          How tourist tax-free works
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed">
          <li>
            Spend at least <strong>{formatJPY(TAX_FREE_MIN_SPEND_JPY)} pre-tax</strong>{" "}
            at a single participating store on the same day, and show your
            passport at the till (or the store&apos;s tax-free counter).
          </li>
          <li>
            <strong>Consumables</strong> — whisky and sake count — are capped at{" "}
            {formatJPY(CONSUMABLES_MAX_SPEND_JPY)} per store per day and are
            sealed in a bag you must not open until you leave Japan.
          </li>
          <li>
            <strong>General goods</strong> (watches, game consoles/cartridges)
            have no upper cap and can be used in Japan.
          </li>
          <li>
            Big stores like Yodobashi, Bic Camera and Komehyo all do tax-free;
            small shops in Nakano Broadway often don&apos;t — ask first.
          </li>
          <li className="text-amber-700 dark:text-amber-400">
            ⚠️ Japan plans to switch to a refund-at-departure system from 1
            November 2026 — after this trip, but verify the current rules
            before you fly.
          </li>
        </ul>
      </section>
    </div>
  );
}
