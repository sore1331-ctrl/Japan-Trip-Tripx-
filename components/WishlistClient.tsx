"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/Modal";
import Price from "@/components/Price";
import ItemForm, { ItemPayload } from "@/components/ItemForm";
import CategoryManager from "@/components/CategoryManager";
import { apiMutate, useApi } from "@/lib/hooks";
import { formatGBP, formatJPY } from "@/lib/format";
import { Category, Fx, Item, Place, Status, Trip } from "@/lib/types";
import { useTrip } from "@/components/TripProvider";
import { tripCountdown } from "@/lib/trip";
import { categoryBadge, categoryBadgeStyle, STATUS_LABELS, STATUS_STYLES } from "@/lib/ui";

type GroupBy = "none" | "category" | "status";
const STATUSES: Status[] = ["want", "done", "skipped"];

export default function WishlistClient() {
  const { tripId } = useTrip();
  const { data: items, loading, error, refetch } = useApi<Item[]>(`/api/items?trip=${tripId}`);
  const { data: places } = useApi<Place[]>(`/api/places?trip=${tripId}`);
  const {
    data: categories,
    refetch: refetchCategories,
  } = useApi<Category[]>(`/api/categories?trip=${tripId}`);
  const { data: fx } = useApi<Fx>(`/api/fx?trip=${tripId}`);
  const { data: trip } = useApi<Trip>(`/api/trips/${tripId}`);
  const rate = fx?.rate ?? null;
  const countdown = tripCountdown(trip?.trip_start, trip?.trip_end);

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("category");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [doneItem, setDoneItem] = useState<Item | null>(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [copied, setCopied] = useState(false);

  const placeName = useMemo(() => {
    const map = new Map<string, string>();
    places?.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [places]);

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    categories?.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    return (items ?? []).filter(
      (i) =>
        (categoryFilter === "all" || i.category_id === categoryFilter) &&
        (statusFilter === "all" || i.status === statusFilter)
    );
  }, [items, categoryFilter, statusFilter]);

  const groups = useMemo(() => {
    if (groupBy === "none")
      return [{ key: "all", label: null as string | null, items: filtered }];
    if (groupBy === "category")
      return (categories ?? [])
        .map((c) => ({
          key: c.id,
          label: c.name as string | null,
          items: filtered.filter((i) => i.category_id === c.id),
        }))
        .filter((g) => g.items.length > 0);
    return STATUSES.map((s) => ({
      key: s,
      label: STATUS_LABELS[s] as string | null,
      items: filtered.filter((i) => i.status === s),
    })).filter((g) => g.items.length > 0);
  }, [filtered, groupBy, categories]);

  async function saveItem(payload: ItemPayload) {
    if (editing) {
      await apiMutate(`/api/items/${editing.id}`, "PATCH", payload);
    } else {
      await apiMutate("/api/items", "POST", { ...payload, trip_id: tripId });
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
    if (status === "done") {
      setDoneItem(item);
      return;
    }
    await apiMutate(`/api/items/${item.id}`, "PATCH", {
      status,
      actual_price_jpy: null,
    });
    refetch();
  }

  function exportMarkdown() {
    const lines: string[] = ["# Trip wishlist", ""];
    for (const cat of categories ?? []) {
      const catItems = (items ?? []).filter((i) => i.category_id === cat.id);
      if (catItems.length === 0) continue;
      lines.push(`## ${cat.name}`, "");
      for (const i of catItems) {
        const check = i.status === "done" ? "x" : " ";
        const parts = [i.name];
        if (i.priority === "must-have") parts.push("(must-do)");
        if (i.target_price_jpy != null) {
          let price = `est. ${formatJPY(i.target_price_jpy)}`;
          if (rate) price += ` / ~${formatGBP(i.target_price_jpy * rate)}`;
          parts.push(`— ${price}`);
        }
        if (i.status === "done" && i.actual_price_jpy != null)
          parts.push(`— spent ${formatJPY(i.actual_price_jpy)}`);
        if (i.status === "skipped") parts.push("— skipped");
        const placeNames = i.place_ids
          .map((id) => placeName.get(id))
          .filter(Boolean)
          .join(", ");
        if (placeNames) parts.push(`— ${placeNames}`);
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
          <h1 className="flex items-center gap-2 text-xl font-bold">
            Wishlist
            {countdown && (
              <span className="rounded-full bg-gradient-to-br from-orange-500/15 to-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {countdown}
              </span>
            )}
          </h1>
          <p className="text-xs text-stone-500">
            {items ? `${items.length} entries` : "…"}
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
          <button
            onClick={() => setCategoryFilter("all")}
            className={`chip border ${
              categoryFilter === "all"
                ? "border-orange-400/60 bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/25"
                : "chip-glass"
            }`}
          >
            All categories
          </button>
          {(categories ?? []).map((c) => (
            <button
              key={c.id}
              onClick={() => setCategoryFilter(c.id)}
              className={`chip border ${
                categoryFilter === c.id
                  ? "border-orange-400/60 bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/25"
                  : "chip-glass"
              }`}
            >
              {c.name}
            </button>
          ))}
          <button
            onClick={() => setManagingCategories(true)}
            className="chip border border-dashed border-stone-400 text-stone-500 dark:border-stone-600 dark:text-stone-400"
            title="Manage categories"
          >
            ⚙ Edit
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2">
            {(["all", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`chip border ${
                  statusFilter === s
                    ? "border-stone-800 bg-stone-800 text-white dark:border-stone-200 dark:bg-stone-200 dark:text-stone-900"
                    : "chip-glass"
                }`}
              >
                {s === "all" ? "All" : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-stone-500">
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
      {loading && <p className="py-8 text-center text-sm text-stone-500">Loading…</p>}
      {error && (
        <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      {!loading && !error && filtered.length === 0 && (
        items?.length ? (
          <div className="card py-10 text-center text-sm text-stone-500">
            Nothing matches these filters.
          </div>
        ) : (
          <div className="card space-y-4 py-8 text-center">
            <p className="text-3xl" aria-hidden>🎯</p>
            <h2 className="text-base font-semibold">Start your wishlist</h2>
            <ol className="mx-auto max-w-sm space-y-2 text-left text-sm text-stone-600 dark:text-stone-300">
              <li>
                <strong>1.</strong>{" "}
                {(categories ?? []).length > 0 ? (
                  <>Categories ready ✓</>
                ) : (
                  <button
                    className="underline decoration-rose-400 underline-offset-2"
                    onClick={() => setManagingCategories(true)}
                  >
                    Create a couple of categories
                  </button>
                )}{" "}
                <span className="text-stone-400">
                  (e.g. Sightseeing, Food, Shopping)
                </span>
              </li>
              <li>
                <strong>2.</strong> Add anything you want to buy, see, do or
                eat — with a target price if it costs money.
              </li>
              <li>
                <strong>3.</strong> Tag entries to places so they pop up on the
                map and itinerary.
              </li>
            </ol>
            <button
              className="btn-primary mx-auto"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              + Add your first wish
            </button>
          </div>
        )
      )}

      {groups.map((group) => (
        <section key={group.key} className="space-y-2">
          {group.label && (
            <h2 className="pt-1 text-sm font-semibold text-stone-500 dark:text-stone-400">
              {group.label}{" "}
              <span className="font-normal">({group.items.length})</span>
            </h2>
          )}
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((item) => {
              const cat = categoryById.get(item.category_id);
              return (
                <article key={item.id} className="card space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-medium leading-snug">
                        {item.priority === "must-have" && (
                          <span title="Must-do" className="mr-1">⭐</span>
                        )}
                        {item.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {cat && (
                          <span
                            className={`badge ${categoryBadge(cat.color)}`}
                            style={categoryBadgeStyle(cat.color)}
                          >
                            {cat.name}
                          </span>
                        )}
                        <span className={`badge ${STATUS_STYLES[item.status]}`}>
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                    </div>
                    <button
                      className="shrink-0 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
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
                    {item.status === "done" && item.actual_price_jpy != null ? (
                      <>
                        <Price jpy={item.actual_price_jpy} rate={rate} />
                        <span className="ml-1 text-xs text-stone-400">spent</span>
                        {item.target_price_jpy != null && (
                          <span className="ml-2 text-xs text-stone-400">
                            (est. {formatJPY(item.target_price_jpy)})
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <Price jpy={item.target_price_jpy} rate={rate} />
                        {item.target_price_jpy != null && (
                          <span className="ml-1 text-xs text-stone-400">est.</span>
                        )}
                      </>
                    )}
                  </div>

                  {item.place_ids.length > 0 && (
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      📍{" "}
                      {item.place_ids
                        .map((id) => placeName.get(id))
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}

                  {item.notes && (
                    <p className="line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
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
                            ? s === "done"
                              ? "border-green-600 bg-green-600 text-white"
                              : "border-stone-700 bg-stone-700 text-white dark:border-stone-300 dark:bg-stone-300 dark:text-stone-900"
                            : "border-stone-200 text-stone-500 hover:border-stone-400 dark:border-stone-700 dark:text-stone-400"
                        }`}
                      >
                        {STATUS_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {formOpen && (
        <Modal
          title={editing ? "Edit entry" : "Add to wishlist"}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        >
          {(categories ?? []).length === 0 ? (
            <div className="space-y-3 text-sm text-stone-500">
              <p>You need at least one category first.</p>
              <button
                className="btn-primary"
                onClick={() => {
                  setFormOpen(false);
                  setManagingCategories(true);
                }}
              >
                Create categories
              </button>
            </div>
          ) : (
            <ItemForm
              item={editing}
              categories={categories ?? []}
              places={places ?? []}
              onSave={saveItem}
              onDelete={editing ? deleteItem : undefined}
            />
          )}
        </Modal>
      )}

      {managingCategories && (
        <CategoryManager
          categories={categories ?? []}
          onClose={() => setManagingCategories(false)}
          onChanged={() => {
            refetchCategories();
            refetch();
          }}
        />
      )}

      {doneItem && (
        <DoneModal
          item={doneItem}
          rate={rate}
          onClose={() => setDoneItem(null)}
          onConfirm={async (price) => {
            await apiMutate(`/api/items/${doneItem.id}`, "PATCH", {
              status: "done",
              actual_price_jpy: price,
            });
            setDoneItem(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}

function DoneModal({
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
    <Modal title={`Done: ${item.name}`} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="spent-price">
            Amount spent (JPY) — leave empty if free
          </label>
          <input
            id="spent-price"
            className="input"
            type="number"
            min="0"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            autoFocus
          />
          {parsed != null && !Number.isNaN(parsed) && rate != null && (
            <p className="mt-1 text-xs text-stone-500">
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
          {saving ? "Saving…" : "Mark as done"}
        </button>
      </div>
    </Modal>
  );
}
