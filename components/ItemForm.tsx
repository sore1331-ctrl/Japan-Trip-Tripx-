"use client";

import { useState } from "react";
import { Category, Item, Place, Priority, Status } from "@/lib/types";

export interface ItemPayload {
  name: string;
  category_id: string;
  target_price_jpy: number | null;
  priority: Priority;
  status: Status;
  notes: string | null;
  place_ids: string[];
}

export default function ItemForm({
  item,
  categories,
  places,
  onSave,
  onDelete,
}: {
  item: Item | null;
  categories: Category[];
  places: Place[];
  onSave: (payload: ItemPayload) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [categoryId, setCategoryId] = useState(
    item?.category_id ?? categories[0]?.id ?? ""
  );
  const [targetPrice, setTargetPrice] = useState(
    item?.target_price_jpy?.toString() ?? ""
  );
  const [priority, setPriority] = useState<Priority>(
    item?.priority ?? "nice-to-have"
  );
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [placeIds, setPlaceIds] = useState<string[]>(item?.place_ids ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePlace(id: string) {
    setPlaceIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        category_id: categoryId,
        target_price_jpy: targetPrice ? parseInt(targetPrice, 10) : null,
        priority,
        status: item?.status ?? "want",
        notes: notes.trim() || null,
        place_ids: placeIds,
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
          placeholder="e.g. Hibiki whisky, teamLab, Senso-ji…"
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
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="item-price">Est. price (JPY)</label>
          <input
            id="item-price"
            className="input"
            type="number"
            min="0"
            inputMode="numeric"
            value={targetPrice}
            onChange={(e) => setTargetPrice(e.target.value)}
            placeholder="optional"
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
                  ? "border-orange-400/70 bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:border-orange-400/40 dark:text-rose-300"
                  : "border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
              }`}
            >
              {p === "must-have" ? "⭐ Must-do" : "Nice-to-have"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Places</span>
        {places.length === 0 ? (
          <p className="text-sm text-stone-500">No places yet — add some on the Places tab.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {places.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePlace(p.id)}
                className={`chip border ${
                  placeIds.includes(p.id)
                    ? "border-orange-400/70 bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:border-orange-400/40 dark:text-rose-300"
                    : "border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
                }`}
              >
                {p.name}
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
          placeholder="Model number, opening times, backup options…"
        />
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          className="btn-primary flex-1"
          disabled={saving || !categoryId}
        >
          {saving ? "Saving…" : item ? "Save changes" : "Add to wishlist"}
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
