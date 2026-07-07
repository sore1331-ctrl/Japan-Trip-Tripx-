"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/Modal";
import Price from "@/components/Price";
import ItemForm, { ItemPayload } from "@/components/ItemForm";
import { apiMutate, useApi } from "@/lib/hooks";
import { formatGBP, formatJPY } from "@/lib/format";
import { CATEGORIES, Category, Fx, Item, Status, Store } from "@/lib/types";
import { CATEGORY_STYLES, STATUS_LABELS, STATUS_STYLES } from "@/lib/ui";

type GroupBy = "none" | "category" | "status";
const STATUSES: Status[] = ["want", "bought", "skipped"];

export default function ShortlistClient() {
  const { data: items, loading, error, refetch } = useApi<Item[]>("/api/items");
  const { data: stores } = useApi<Store[]>("/api/stores");
  const { data: fx } = useApi<Fx>("/api/fx");
  const rate = fx?.rate ?? null;

  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("category");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [buyingItem, setBuyingItem] = useState<Item | null>(null);
  const [copied, setCopied] = useState(false);

  const storeName = useMemo(() => {
    const map = new Map<string, string>();
    stores?.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [stores]);

  const filtered = useMemo(() => {
    return (items ?? []).filter(
      (i) =>
        (categoryFilter === "all" || i.category === categoryFilter) &&
        (statusFilter === "all" || i.status === statusFilter)
    );
  }, [items, categoryFilter, statusFilter]);

  const groups = useMemo(() => {
    if (groupBy === "none") return [{ label: null as string | null, items: filtered }];
    if (groupBy === "category")
      return CATEGORIES.map((c) => ({
        label: c as string | null,
        items: filtered.filter((i) => i.category === c),
      })).filter((g) => g.items.length > 0);
    return STATUSES.map((s) => ({
      label: STATUS_LABELS[s] as string | null,
      items: filtered.filter((i) => i.status === s),
    })).filter((g) => g.items.length > 0);
  }, [filtered, groupBy]);

  async function saveItem(payload: ItemPayload) {
    if (editing) {
      await apiMutate(`/api/items/${editing.id}`, "PATCH", payload);
    } else {
      await apiMutate("/api/items", "POST", payload);
    }
    setFormOpen(false);
    setEditing(null);
    refetch();
  }

  async function deleteItem() {
    if (!editing) return;
    await apiMutate(`/api/items/${editing.id}`, "DELETE");
    setFormOpen(false);
    setEditing(null);
    refetch();
  }

  async function setStatus(item: Item, status: Status) {
    if (status === "bought") {
      setBuyingItem(item);
      return;
    }
    await apiMutate(`/api/items/${item.id}`, "PATCH", {
      status,
      actual_price_jpy: null,
    });
    refetch();
  }

  function exportMarkdown() {
    const lines: string[] = ["# Japan shopping list", ""];
    for (const cat of CATEGORIES) {
      const catItems = (items ?? []).filter((i) => i.category === cat);
      if (catItems.length === 0) continue;
      lines.push(`## ${cat}`, "");
      for (const i of catItems) {
        const check = i.status === "bought" ? "x" : " ";
        const parts = [i.name];
        if (i.priority === "must-have") parts.push("(must-have)");
        if (i.target_price_jpy != null) {
          let price = `target ${formatJPY(i.target_price_jpy)}`;
          if (rate) price += ` / ~${formatGBP(i.target_price_jpy * rate)}`;
          parts.push(`— ${price}`);
        }
        if (i.status === "bought" && i.actual_price_jpy != null)
          parts.push(`— paid ${formatJPY(i.actual_price_jpy)}`);
        if (i.status === "skipped") parts.push("— skipped");
        const storeNames = i.store_ids
          .map((id) => storeName.get(id))
          .filter(Boolean)
          .join(", ");
        if (storeNames) parts.push(`— ${storeNames}`);
        lines.push(`- [${check}] ${parts.join(" ")}`);
      }
      lines.push("");
    }
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Shortlist</h1>
          <p className="text-xs text-zinc-500">
            {items ? `${items.length} items` : "…"}
            {fx && (
              <span>
                {" · £1 = "}
                {formatJPY(1 / fx.rate)}
                {fx.isManual ? " (manual)" : ""}
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn-secondary px-3"
            onClick={exportMarkdown}
            disabled={!items?.length}
          >
            {copied ? "Copied ✓" : "Export"}
          </button>
          <button
            className="btn-primary px-3"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Add
          </button>
        </div>
      </header>

      {/* Filters */}
      <div className="space-y-2">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {(["all", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`chip border ${
                categoryFilter === c
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
              }`}
            >
              {c === "all" ? "All categories" : c}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2">
            {(["all", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`chip border ${
                  statusFilter === s
                    ? "border-zinc-800 bg-zinc-800 text-white dark:border-zinc-200 dark:bg-zinc-200 dark:text-zinc-900"
                    : "border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                }`}
              >
                {s === "all" ? "All" : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-zinc-500">
            Group by
            <select
              className="input w-auto py-1 text-xs"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupBy)}
            >
              <option value="category">Category</option>
              <option value="status">Status</option>
              <option value="none">None</option>
            </select>
          </label>
        </div>
      </div>

      {/* List */}
      {loading && <p className="py-8 text-center text-sm text-zinc-500">Loading…</p>}
      {error && (
        <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      {!loading && !error && filtered.length === 0 && (
        <div className="card py-10 text-center text-sm text-zinc-500">
          {items?.length
            ? "Nothing matches these filters."
            : "No items yet — tap “+ Add” to start your shortlist."}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.label ?? "all"} className="space-y-2">
          {group.label && (
            <h2 className="pt-1 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
              {group.label}{" "}
              <span className="font-normal">({group.items.length})</span>
            </h2>
          )}
          {group.items.map((item) => (
            <article key={item.id} className="card space-y-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-medium leading-snug">
                    {item.priority === "must-have" && (
                      <span title="Must-have" className="mr-1">⭐</span>
                    )}
                    {item.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className={`badge ${CATEGORY_STYLES[item.category]}`}>
                      {item.category}
                    </span>
                    <span className={`badge ${STATUS_STYLES[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>
                </div>
                <button
                  className="shrink-0 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  aria-label={`Edit ${item.name}`}
                  onClick={() => {
                    setEditing(item);
                    setFormOpen(true);
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M11.3 2.3a1.5 1.5 0 012.4 2.4l-7.9 7.9-3.1.7.7-3.1 7.9-7.9z"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              <div className="text-sm">
                {item.status === "bought" && item.actual_price_jpy != null ? (
                  <>
                    <Price jpy={item.actual_price_jpy} rate={rate} />
                    <span className="ml-1 text-xs text-zinc-400">paid</span>
                    {item.target_price_jpy != null && (
                      <span className="ml-2 text-xs text-zinc-400">
                        (target {formatJPY(item.target_price_jpy)})
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <Price jpy={item.target_price_jpy} rate={rate} />
                    {item.target_price_jpy != null && (
                      <span className="ml-1 text-xs text-zinc-400">target</span>
                    )}
                  </>
                )}
              </div>

              {item.store_ids.length > 0 && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  📍{" "}
                  {item.store_ids
                    .map((id) => storeName.get(id))
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}

              {item.notes && (
                <p className="line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
                  {item.notes}
                </p>
              )}

              <div className="flex gap-1.5 pt-0.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={() => item.status !== s && setStatus(item, s)}
                    className={`chip flex-1 border text-center ${
                      item.status === s
                        ? s === "bought"
                          ? "border-green-600 bg-green-600 text-white"
                          : "border-zinc-700 bg-zinc-700 text-white dark:border-zinc-300 dark:bg-zinc-300 dark:text-zinc-900"
                        : "border-zinc-200 text-zinc-500 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-400"
                    }`}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>
      ))}

      {formOpen && (
        <Modal
          title={editing ? "Edit item" : "Add item"}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        >
          <ItemForm
            item={editing}
            stores={stores ?? []}
            onSave={saveItem}
            onDelete={editing ? deleteItem : undefined}
          />
        </Modal>
      )}

      {buyingItem && (
        <BoughtModal
          item={buyingItem}
          rate={rate}
          onClose={() => setBuyingItem(null)}
          onConfirm={async (price) => {
            await apiMutate(`/api/items/${buyingItem.id}`, "PATCH", {
              status: "bought",
              actual_price_jpy: price,
            });
            setBuyingItem(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}

function BoughtModal({
  item,
  rate,
  onClose,
  onConfirm,
}: {
  item: Item;
  rate: number | null;
  onClose: () => void;
  onConfirm: (price: number | null) => Promise<void>;
}) {
  const [price, setPrice] = useState(item.target_price_jpy?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const parsed = price ? parseInt(price, 10) : null;

  return (
    <Modal title={`Bought: ${item.name}`} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="paid-price">
            Actual price paid (JPY)
          </label>
          <input
            id="paid-price"
            className="input"
            type="number"
            min="0"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            autoFocus
          />
          {parsed != null && !Number.isNaN(parsed) && rate != null && (
            <p className="mt-1 text-xs text-zinc-500">
              ≈ {formatGBP(parsed * rate)}
            </p>
          )}
        </div>
        <button
          className="btn-primary w-full"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await onConfirm(
              parsed != null && !Number.isNaN(parsed) ? parsed : null
            );
          }}
        >
          {saving ? "Saving…" : "Mark as bought"}
        </button>
      </div>
    </Modal>
  );
}
