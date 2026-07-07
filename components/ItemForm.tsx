"use client";

import { useState } from "react";
import { CATEGORIES, Category, Item, Priority, Status, Store } from "@/lib/types";

export interface ItemPayload {
  name: string;
  category: Category;
  target_price_jpy: number | null;
  priority: Priority;
  status: Status;
  notes: string | null;
  store_ids: string[];
}

export default function ItemForm({
  item,
  stores,
  onSave,
  onDelete,
}: {
  item: Item | null;
  stores: Store[];
  onSave: (payload: ItemPayload) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState<Category>(item?.category ?? "Whisky");
  const [targetPrice, setTargetPrice] = useState(
    item?.target_price_jpy?.toString() ?? ""
  );
  const [priority, setPriority] = useState<Priority>(
    item?.priority ?? "nice-to-have"
  );
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [storeIds, setStoreIds] = useState<string[]>(item?.store_ids ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleStore(id: string) {
    setStoreIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        category,
        target_price_jpy: targetPrice ? parseInt(targetPrice, 10) : null,
        priority,
        status: item?.status ?? "want",
        notes: notes.trim() || null,
        store_ids: storeIds,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label" htmlFor="item-name">Name</label>
        <input
          id="item-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Hibiki Japanese Harmony"
          required
          autoFocus={!item}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="item-category">Category</label>
          <select
            id="item-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="item-price">Target price (JPY)</label>
          <input
            id="item-price"
            className="input"
            type="number"
            min="0"
            inputMode="numeric"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="e.g. 12000"
          />
        </div>
      </div>

      <div>
        <span className="label">Priority</span>
        <div className="flex gap-2">
          {(["must-have", "nice-to-have"] as Priority[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriority(p)}
              className={`chip border ${
                priority === p
                  ? "border-rose-600 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-500/10 dark:text-rose-300"
                  : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
              }`}
            >
              {p === "must-have" ? "⭐ Must-have" : "Nice-to-have"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Stores</span>
        {stores.length === 0 ? (
          <p className="text-sm text-zinc-500">No stores yet — add some on the Stores tab.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {stores.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleStore(s.id)}
                className={`chip border ${
                  storeIds.includes(s.id)
                    ? "border-rose-600 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-500/10 dark:text-rose-300"
                    : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="item-notes">Notes</label>
        <textarea
          id="item-notes"
          className="input min-h-20"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Vintage, model number, colour, backup options…"
        />
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {saving ? "Saving…" : item ? "Save changes" : "Add item"}
        </button>
        {item && onDelete && (
          <button
            type="button"
            className="btn-secondary text-red-600 dark:text-red-400"
            onClick={() => {
              if (confirm(`Delete "${item.name}"?`)) onDelete();
            }}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
