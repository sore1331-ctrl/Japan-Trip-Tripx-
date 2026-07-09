"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiMutate, useApi } from "@/lib/hooks";
import { formatGBP, formatJPY } from "@/lib/format";
import { Category, Expense, Fx, Item, Trip } from "@/lib/types";
import { useTrip } from "@/components/TripProvider";
import { categoryBadge, categoryBadgeStyle } from "@/lib/ui";

export default function BudgetClient() {
  const { tripId } = useTrip();
  const { data: settings, refetch: refetchSettings } =
    useApi<Trip>(`/api/trips/${tripId}`);
  const { data: items } = useApi<Item[]>(`/api/items?trip=${tripId}`);
  const {
    data: expenses,
    refetch: refetchExpenses,
  } = useApi<Expense[]>(`/api/expenses?trip=${tripId}`);
  const { data: categories } = useApi<Category[]>(`/api/categories?trip=${tripId}`);
  const { data: fx, refetch: refetchFx } = useApi<Fx>(`/api/fx?trip=${tripId}`);
  const rate = fx?.rate ?? null;

  const [budgetInput, setBudgetInput] = useState("");
  const [fxInput, setFxInput] = useState(""); // ¥ per £1 — friendlier to type
  const [savingBudget, setSavingBudget] = useState(false);
  const [savingFx, setSavingFx] = useState(false);
  const [addingExpense, setAddingExpense] = useState(false);

  useEffect(() => {
    if (settings?.budget_gbp != null) setBudgetInput(String(settings.budget_gbp));
  }, [settings?.budget_gbp]);

  useEffect(() => {
    if (settings?.manual_fx_rate != null)
      setFxInput((1 / Number(settings.manual_fx_rate)).toFixed(2));
  }, [settings?.manual_fx_rate]);

  const doneItems = useMemo(
    () => (items ?? []).filter((i) => i.status === "done"),
    [items]
  );
  const itemsSpentJpy = doneItems.reduce(
    (sum, i) => sum + (i.actual_price_jpy ?? 0),
    0
  );
  const expensesSpentJpy = (expenses ?? []).reduce(
    (sum, e) => sum + e.amount_jpy,
    0
  );
  const spentJpy = itemsSpentJpy + expensesSpentJpy;
  const spentGbp = rate != null ? spentJpy * rate : null;
  const budget = settings?.budget_gbp != null ? Number(settings.budget_gbp) : null;
  const remaining = budget != null && spentGbp != null ? budget - spentGbp : null;
  const pct =
    budget != null && budget > 0 && spentGbp != null
      ? Math.min(100, (spentGbp / budget) * 100)
      : 0;

  // Per-category totals across wishlist purchases AND expenses
  const byCategory = useMemo(() => {
    const totals = new Map<string | null, { spent: number; count: number }>();
    const bump = (key: string | null, amount: number) => {
      const t = totals.get(key) ?? { spent: 0, count: 0 };
      t.spent += amount;
      t.count += 1;
      totals.set(key, t);
    };
    for (const i of doneItems)
      if (i.actual_price_jpy != null) bump(i.category_id, i.actual_price_jpy);
    for (const e of expenses ?? []) bump(e.category_id, e.amount_jpy);
    return totals;
  }, [doneItems, expenses]);

  async function saveBudget() {
    setSavingBudget(true);
    try {
      await apiMutate(`/api/trips/${tripId}`, "PATCH", {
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
      await apiMutate(`/api/trips/${tripId}`, "PATCH", {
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
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Budget</h1>
          <p className="text-xs text-stone-500">
            {doneItems.length} wishlist buy{doneItems.length === 1 ? "" : "s"} ·{" "}
            {(expenses ?? []).length} expense
            {(expenses ?? []).length === 1 ? "" : "s"}
          </p>
        </div>
        <button className="btn-primary px-3" onClick={() => setAddingExpense(true)}>
          + Expense
        </button>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Overall budget */}
        <section className="card space-y-3">
          <h2 className="text-sm font-semibold">Overall budget</h2>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">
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
            <button
              className="btn-primary"
              onClick={saveBudget}
              disabled={savingBudget}
            >
              {savingBudget ? "Saving…" : "Save"}
            </button>
          </div>

          {budget != null && spentGbp != null ? (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span>
                  Spent{" "}
                  <strong className="tabular-nums">{formatGBP(spentGbp)}</strong>{" "}
                  <span className="text-xs text-stone-500">
                    ({formatJPY(spentJpy)})
                  </span>
                </span>
                <span
                  className={
                    remaining != null && remaining < 0
                      ? "font-semibold text-red-600 dark:text-red-400"
                      : "text-stone-500"
                  }
                >
                  {remaining != null && remaining < 0
                    ? `${formatGBP(Math.abs(remaining))} over`
                    : `${formatGBP(remaining ?? 0)} left`}
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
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
              <p className="text-right text-xs text-stone-500">
                {Math.round(pct)}% of {formatGBP(budget)}
              </p>
            </>
          ) : (
            <p className="text-xs text-stone-500">
              Set a budget to see progress. Wishlist entries marked Done and
              logged expenses both count.
            </p>
          )}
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
                <span className="text-xs text-stone-500">
                  live ECB rate{fx.date ? ` (${fx.date})` : ""}
                </span>
              )}
            </p>
          )}
          {fx?.isManual && fx.liveRate != null && (
            <p className="text-xs text-stone-500">
              Live rate is £1 = {formatJPY(1 / fx.liveRate)}
            </p>
          )}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">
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
          <p className="text-xs text-stone-500">
            Lock a rate (¥ per £1) if you exchanged cash at a known rate; clear
            it to go back to the live rate.
          </p>
        </section>

        {/* By category */}
        <section className="card space-y-2">
          <h2 className="text-sm font-semibold">By category</h2>
          {(categories ?? []).map((cat) => {
            const t = byCategory.get(cat.id);
            if (!t) return null;
            return (
              <CategoryRow
                key={cat.id}
                label={cat.name}
                color={cat.color}
                spent={t.spent}
                count={t.count}
                rate={rate}
              />
            );
          })}
          {byCategory.has(null) && (
            <CategoryRow
              label="Uncategorised"
              color="zinc"
              spent={byCategory.get(null)!.spent}
              count={byCategory.get(null)!.count}
              rate={rate}
            />
          )}
          {byCategory.size === 0 && (
            <p className="text-xs text-stone-500">
              Nothing spent yet — totals appear here as you buy and log.
            </p>
          )}
        </section>

        {/* Expenses */}
        <section className="card space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Expenses</h2>
            <span className="text-xs text-stone-500">
              {formatJPY(expensesSpentJpy)}
              {rate != null && ` ≈ ${formatGBP(expensesSpentJpy * rate)}`}
            </span>
          </div>
          {(expenses ?? []).length === 0 && (
            <p className="text-xs text-stone-500">
              Log meals, trains, tickets, hotels — anything outside the wishlist.
            </p>
          )}
          <ul className="divide-y divide-stone-100 dark:divide-stone-800">
            {(expenses ?? []).map((e) => {
              const cat = categories?.find((c) => c.id === e.category_id);
              return (
                <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{e.name}</p>
                    <p className="text-[11px] text-stone-400">
                      {new Date(e.spent_on + "T00:00:00").toLocaleDateString(
                        "en-GB",
                        { day: "numeric", month: "short" }
                      )}
                      {cat && (
                        <span
                          className={`badge ml-1.5 ${categoryBadge(cat.color)}`}
                          style={categoryBadgeStyle(cat.color)}
                        >
                          {cat.name}
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 tabular-nums">
                    {formatJPY(e.amount_jpy)}
                    {rate != null && (
                      <span className="ml-1 text-xs text-stone-500">
                        ≈ {formatGBP(e.amount_jpy * rate)}
                      </span>
                    )}
                  </span>
                  <button
                    className="shrink-0 rounded p-1 text-stone-400 hover:text-red-600 dark:hover:text-red-400"
                    aria-label={`Delete expense ${e.name}`}
                    onClick={async () => {
                      if (confirm(`Delete "${e.name}"?`)) {
                        await apiMutate(`/api/expenses/${e.id}`, "DELETE");
                        refetchExpenses();
                      }
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M4 4l8 8M12 4l-8 8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {addingExpense && (
        <ExpenseModal
          categories={categories ?? []}
          rate={rate}
          onClose={() => setAddingExpense(false)}
          onSaved={() => {
            setAddingExpense(false);
            refetchExpenses();
          }}
        />
      )}
    </div>
  );
}

function CategoryRow({
  label,
  color,
  spent,
  count,
  rate,
}: {
  label: string;
  color: string;
  spent: number;
  count: number;
  rate: number | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-stone-100 py-1.5 text-sm last:border-0 dark:border-stone-800">
      <span
        className={`badge ${categoryBadge(color)}`}
        style={categoryBadgeStyle(color)}
      >
        {label}
      </span>
      <div className="text-right">
        <div className="tabular-nums">
          {formatJPY(spent)}
          {rate != null && (
            <span className="text-xs text-stone-500"> ≈ {formatGBP(spent * rate)}</span>
          )}
        </div>
        <div className="text-[11px] text-stone-400">
          {count} entr{count === 1 ? "y" : "ies"}
        </div>
      </div>
    </div>
  );
}

function ExpenseModal({
  categories,
  rate,
  onClose,
  onSaved,
}: {
  categories: Category[];
  rate: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { tripId } = useTrip();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [spentOn, setSpentOn] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = amount ? parseInt(amount, 10) : null;

  async function save() {
    if (!name.trim() || parsed == null || Number.isNaN(parsed)) return;
    setSaving(true);
    setError(null);
    try {
      await apiMutate("/api/expenses", "POST", {
        name: name.trim(),
        amount_jpy: parsed,
        category_id: categoryId || null,
        spent_on: spentOn,
        trip_id: tripId,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
      setSaving(false);
    }
  }

  return (
    <Modal title="Log expense" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="expense-name">What was it?</label>
          <input
            id="expense-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ramen lunch, JR pass, museum ticket…"
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="expense-amount">Amount (JPY)</label>
            <input
              id="expense-amount"
              className="input"
              type="number"
              min="0"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 1200"
            />
            {parsed != null && !Number.isNaN(parsed) && rate != null && (
              <p className="mt-1 text-xs text-stone-500">
                ≈ {formatGBP(parsed * rate)}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="expense-date">Date</label>
            <input
              id="expense-date"
              className="input"
              type="date"
              value={spentOn}
              onChange={(e) => setSpentOn(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="expense-category">
            Category (optional)
          </label>
          <select
            id="expense-category"
            className="input"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">— none —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button
          className="btn-primary w-full"
          disabled={saving || !name.trim() || parsed == null || Number.isNaN(parsed)}
          onClick={save}
        >
          {saving ? "Saving…" : "Log expense"}
        </button>
      </div>
    </Modal>
  );
}
