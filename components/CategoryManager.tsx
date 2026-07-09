"use client";

import { useEffect, useRef, useState } from "react";
import Modal from "@/components/Modal";
import { apiMutate } from "@/lib/hooks";
import {
  CATEGORY_SWATCHES,
  categoryBadge,
  categoryBadgeStyle,
  isHexColor,
} from "@/lib/ui";
import type { Category } from "@/lib/types";
import { useTrip } from "@/components/TripProvider";

const COLOR_KEYS = Object.keys(CATEGORY_SWATCHES);

const SELECTED_RING =
  "ring-2 ring-stone-900 ring-offset-2 dark:ring-white dark:ring-offset-stone-900";

/** Preset swatches plus a native colour-wheel input for any custom hex. */
function ColorPicker({
  value,
  onPick,
  idPrefix,
}: {
  value: string;
  onPick: (color: string) => void;
  idPrefix: string;
}) {
  const custom = isHexColor(value);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {COLOR_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={`Colour ${key}`}
          className={`h-6 w-6 rounded-full ${CATEGORY_SWATCHES[key]} ${
            value === key ? SELECTED_RING : ""
          }`}
          onClick={() => onPick(key)}
        />
      ))}
      <label
        htmlFor={`${idPrefix}-wheel`}
        title="Any colour"
        className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full p-[2px] ${
          custom ? SELECTED_RING : ""
        }`}
        style={{
          background:
            "conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
      >
        <input
          id={`${idPrefix}-wheel`}
          type="color"
          className="color-wheel h-full w-full rounded-full"
          value={custom ? value : "#e11d48"}
          onChange={(e) => onPick(e.target.value)}
          aria-label="Custom colour wheel"
        />
      </label>
    </div>
  );
}

export default function CategoryManager({
  categories,
  onClose,
  onChanged,
}: {
  categories: Category[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { tripId } = useTrip();
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(
    COLOR_KEYS[categories.length % COLOR_KEYS.length]
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Live preview while the colour wheel is being dragged; the PATCH is
  // debounced so we don't spam the API on every wheel movement.
  const [preview, setPreview] = useState<Record<string, string>>({});
  const colorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (colorTimer.current) clearTimeout(colorTimer.current);
  }, []);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  function pickColor(cat: Category, color: string) {
    setPreview((p) => ({ ...p, [cat.id]: color }));
    if (colorTimer.current) clearTimeout(colorTimer.current);
    const patch = () =>
      run(() => apiMutate(`/api/categories/${cat.id}`, "PATCH", { color }));
    if (isHexColor(color)) {
      colorTimer.current = setTimeout(patch, 400);
    } else {
      patch();
    }
  }

  function addCategory() {
    if (!newName.trim()) return;
    run(async () => {
      await apiMutate("/api/categories", "POST", {
        name: newName.trim(),
        color: newColor,
        position: categories.length,
        trip_id: tripId,
      });
      setNewName("");
    });
  }

  return (
    <Modal title="Categories" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          {categories.map((cat) => {
            const color = preview[cat.id] ?? cat.color;
            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-orange-100/80 bg-[#fffaf3]/50 p-2.5 dark:border-white/10 dark:bg-orange-50/[0.04]"
              >
                <div className="flex items-center gap-2">
                  <button
                    className={`badge ${categoryBadge(color)}`}
                    style={categoryBadgeStyle(color)}
                    onClick={() =>
                      setEditingId(editingId === cat.id ? null : cat.id)
                    }
                  >
                    {cat.name}
                  </button>
                  <span className="ml-auto" />
                  <button
                    className="text-xs font-medium text-stone-500 underline"
                    onClick={() =>
                      setEditingId(editingId === cat.id ? null : cat.id)
                    }
                  >
                    {editingId === cat.id ? "close" : "edit"}
                  </button>
                  <button
                    className="text-xs font-medium text-red-600 underline dark:text-red-400"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`Delete category "${cat.name}"?`))
                        run(() => apiMutate(`/api/categories/${cat.id}`, "DELETE"));
                    }}
                  >
                    delete
                  </button>
                </div>

                {editingId === cat.id && (
                  <div className="mt-2 space-y-2">
                    <input
                      className="input"
                      defaultValue={cat.name}
                      aria-label={`Rename ${cat.name}`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const name = e.target.value.trim();
                        if (name && name !== cat.name)
                          run(() =>
                            apiMutate(`/api/categories/${cat.id}`, "PATCH", { name })
                          );
                      }}
                    />
                    <ColorPicker
                      value={color}
                      onPick={(c) => pickColor(cat, c)}
                      idPrefix={`cat-${cat.id}`}
                    />
                  </div>
                )}
              </div>
            );
          })}
          {categories.length === 0 && (
            <p className="text-sm text-stone-500">No categories yet — add one below.</p>
          )}
        </div>

        <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
          <span className="label">New category</span>
          <div className="flex gap-2">
            <input
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Temples, Street Food, Museums…"
              onKeyDown={(e) => {
                if (e.key === "Enter") addCategory();
              }}
            />
            <button
              className="btn-primary"
              disabled={busy || !newName.trim()}
              onClick={addCategory}
            >
              Add
            </button>
          </div>
          <ColorPicker value={newColor} onPick={setNewColor} idPrefix="new-cat" />
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
