"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { apiMutate } from "@/lib/hooks";
import { CATEGORY_SWATCHES, categoryBadge } from "@/lib/ui";
import type { Category } from "@/lib/types";

const COLOR_KEYS = Object.keys(CATEGORY_SWATCHES);

export default function CategoryManager({
  categories,
  onClose,
  onChanged,
}: {
  categories: Category[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(
    COLOR_KEYS[categories.length % COLOR_KEYS.length]
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  return (
    <Modal title="Categories" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800"
            >
              <div className="flex items-center gap-2">
                <button
                  className={`badge ${categoryBadge(cat.color)}`}
                  onClick={() =>
                    setEditingId(editingId === cat.id ? null : cat.id)
                  }
                >
                  {cat.name}
                </button>
                <span className="ml-auto" />
                <button
                  className="text-xs font-medium text-zinc-500 underline"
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
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_KEYS.map((key) => (
                      <button
                        key={key}
                        aria-label={`Colour ${key}`}
                        className={`h-6 w-6 rounded-full ${CATEGORY_SWATCHES[key]} ${
                          cat.color === key
                            ? "ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900"
                            : ""
                        }`}
                        onClick={() =>
                          run(() =>
                            apiMutate(`/api/categories/${cat.id}`, "PATCH", {
                              color: key,
                            })
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          {categories.length === 0 && (
            <p className="text-sm text-zinc-500">No categories yet — add one below.</p>
          )}
        </div>

        <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <span className="label">New category</span>
          <div className="flex gap-2">
            <input
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Temples, Ramen, Arcades…"
              onKeyDown={(e) => {
                if (e.key === "Enter" && newName.trim()) {
                  run(async () => {
                    await apiMutate("/api/categories", "POST", {
                      name: newName.trim(),
                      color: newColor,
                      position: categories.length,
                    });
                    setNewName("");
                  });
                }
              }}
            />
            <button
              className="btn-primary"
              disabled={busy || !newName.trim()}
              onClick={() =>
                run(async () => {
                  await apiMutate("/api/categories", "POST", {
                    name: newName.trim(),
                    color: newColor,
                    position: categories.length,
                  });
                  setNewName("");
                })
              }
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_KEYS.map((key) => (
              <button
                key={key}
                aria-label={`New category colour ${key}`}
                className={`h-6 w-6 rounded-full ${CATEGORY_SWATCHES[key]} ${
                  newColor === key
                    ? "ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900"
                    : ""
                }`}
                onClick={() => setNewColor(key)}
              />
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
