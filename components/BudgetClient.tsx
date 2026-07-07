"use client";

import { useEffect, useMemo, useState } from "react";
import { apiMutate, useApi } from "@/lib/hooks";
import { formatGBP, formatJPY } from "@/lib/format";
import { CATEGORIES, Fx, Item, Settings } from "@/lib/types";
import { CATEGORY_STYLES } from "@/lib/ui";

export default function BudgetClient() {
  const { data: settings, refetch: refetchSettings } =
    useApi<Settings>("/api/settings");
  const { data: items } = useApi<Item[]>("/api/items");
  const { data: fx, refetch: refetchFx } = useApi<Fx>("/api/fx");
  const rate = fx?.rate ?? null;

  const [budgetInput, setBudgetInput] = useState("");
  const [fxInput, setFxInput] = useState(""); // ¥ per £1 — friendlier to type
  const [savingBudget, setSavingBudget] = useState(false);
  const [savingFx, setSavingFx] = useState(false);

  useEffect(() => {
    if (settings?.budget_gbp != null) setBudgetInput(String(settings.budget_gbp));
  }, [settings?.budget_gbp]);

  useEffect(() => {
    if (settings?.manual_fx_rate != null)
      setFxInput((1 / Number(settings.manual_fx_rate)).toFixed(2));
  }, [settings?.manual_fx_rate]);

  const bought = useMemo(
    () => (items ?? []).filter((i) => i.status === "bought"),
    [items]
  );
  const spentJpy = bought.reduce((sum, i) => sum + (i.actual_price_jpy ?? 0), 0);
  const spentGbp = rate != null ? spentJpy * rate : null;
  const budget = settings?.budget_gbp != null ? Number(settings.budget_gbp) : null;
  const remaining = budget != null && spentGbp != null ? budget - spentGbp : null;
  const pct =
    budget != null && budget > 0 && spentGbp != null
      ? Math.min(100, (spentGbp / budget) * 100)
      : 0;

  async function saveBudget() {
    setSavingBudget(true);
    try {
      await apiMutate("/api/settings", "PATCH", {
        budget_gbp: budgetInput ? parseFloat(budgetInput) : null,
      });
      refetchSettings();
    } finally {
      setSavingBudget(false);
    }
  }

  async function saveFxOverride(clear: boolean) {
    setSavingFx(true);
    try {
      const yenPerPound = clear ? null : parseFloat(fxInput);
      await apiMutate("/api/settings", "PATCH", {
        manual_fx_rate:
          yenPerPound != null && yenPerPound > 0 ? 1 / yenPerPound : null,
      });
      if (clear) setFxInput("");
      await refetchSettings();
      await refetchFx();
    } finally {
      setSavingFx(false);
    }
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">Budget</h1>
        <p className="text-xs text-zinc-500">
          {bought.length} item{bought.length === 1 ? "" : "s"} bought so far
        </p>
      </header>

      {/* Overall budget */}
      <section className="card space-y-3">
        <h2 className="text-sm font-semibold">Overall budget</h2>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">
              £
            </span>
            <input
              className="input pl-7"
              type="number"
              min="0"
              inputMode="decimal"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder="e.g. 1500"
              aria-label="Budget in GBP"
            />
          </div>
          <button className="btn-primary" onClick={saveBudget} disabled={savingBudget}>
            {savingBudget ? "Saving…" : "Save"}
          </button>
        </div>

        {budget != null && spentGbp != null && (
          <>
            <div className="flex items-baseline justify-between text-sm">
              <span>
                Spent{" "}
                <strong className="tabular-nums">{formatGBP(spentGbp)}</strong>{" "}
                <span className="text-xs text-zinc-500">({formatJPY(spentJpy)})</span>
              </span>
              <span
                className={
                  remaining != null && remaining < 0
                    ? "font-semibold text-red-600 dark:text-red-400"
                    : "text-zinc-500"
                }
              >
                {remaining != null && remaining < 0
                  ? `${formatGBP(Math.abs(remaining))} over`
                  : `${formatGBP(remaining ?? 0)} left`}
              </span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
              role="progressbar"
              aria-valuenow={Math.round(pct)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full transition-all ${
                  remaining != null && remaining < 0
                    ? "bg-red-500"
                    : pct > 85
                      ? "bg-amber-500"
                      : "bg-green-500"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-right text-xs text-zinc-500">
              {Math.round(pct)}% of {formatGBP(budget)}
            </p>
          </>
        )}
        {budget == null && (
          <p className="text-xs text-zinc-500">
            Set a budget to see progress as you mark items bought.
          </p>
        )}
      </section>

      {/* By category */}
      <section className="card space-y-2">
        <h2 className="text-sm font-semibold">By category</h2>
        {CATEGORIES.map((cat) => {
          const catBought = bought.filter((i) => i.category === cat);
          const catSpent = catBought.reduce(
            (sum, i) => sum + (i.actual_price_jpy ?? 0),
            0
          );
          const planned = (items ?? [])
            .filter((i) => i.category === cat && i.status === "want")
            .reduce((sum, i) => sum + (i.target_price_jpy ?? 0), 0);
          return (
            <div
              key={cat}
              className="flex items-center justify-between gap-2 border-b border-zinc-100 py-1.5 text-sm last:border-0 dark:border-zinc-800"
            >
              <span className={`badge ${CATEGORY_STYLES[cat]}`}>{cat}</span>
              <div className="text-right">
                <div className="tabular-nums">
                  {formatJPY(catSpent)}
                  {rate != null && (
                    <span className="text-xs text-zinc-500">
                      {" "}≈ {formatGBP(catSpent * rate)}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {catBought.length} bought
                  {planned > 0 && ` · ${formatJPY(planned)} still planned`}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Exchange rate */}
      <section className="card space-y-3">
        <h2 className="text-sm font-semibold">Exchange rate</h2>
        {fx && (
          <p className="text-sm">
            Using <strong>£1 = {formatJPY(1 / fx.rate)}</strong>{" "}
            {fx.isManual ? (
              <span className="badge bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                manual override
              </span>
            ) : (
              <span className="text-xs text-zinc-500">
                live ECB rate{fx.date ? ` (${fx.date})` : ""}
              </span>
            )}
          </p>
        )}
        {fx?.isManual && fx.liveRate != null && (
          <p className="text-xs text-zinc-500">
            Live rate is £1 = {formatJPY(1 / fx.liveRate)}
          </p>
        )}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">
              ¥
            </span>
            <input
              className="input pl-7"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={fxInput}
              onChange={(e) => setFxInput(e.target.value)}
              placeholder="Yen per £1, e.g. 190"
              aria-label="Manual rate: yen per pound"
            />
          </div>
          <button
            className="btn-primary"
            onClick={() => saveFxOverride(false)}
            disabled={savingFx || !fxInput}
          >
            Lock rate
          </button>
          {fx?.isManual && (
            <button
              className="btn-secondary"
              onClick={() => saveFxOverride(true)}
              disabled={savingFx}
            >
              Clear
            </button>
          )}
        </div>
        <p className="text-xs text-zinc-500">
          Lock a rate (¥ per £1) if you exchanged cash at a known rate; clear it to
          go back to the live rate.
        </p>
      </section>
    </div>
  );
}
