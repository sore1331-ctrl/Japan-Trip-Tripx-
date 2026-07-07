"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Modal from "@/components/Modal";
import Price from "@/components/Price";
import { apiMutate, useApi } from "@/lib/hooks";
import { Fx, Item, Store } from "@/lib/types";
import { CATEGORY_STYLES, STATUS_LABELS, STATUS_STYLES } from "@/lib/ui";
import type { Category } from "@/lib/types";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800 md:h-80" />
  ),
});

interface StoreDraft {
  id: string | null;
  name: string;
  area: string;
  categories: string;
  hours_text: string;
  latitude: string;
  longitude: string;
}

const EMPTY_DRAFT: StoreDraft = {
  id: null,
  name: "",
  area: "",
  categories: "",
  hours_text: "",
  latitude: "",
  longitude: "",
};

export default function StoresClient() {
  const { data: stores, loading, error, refetch } = useApi<Store[]>("/api/stores");
  const { data: items } = useApi<Item[]>("/api/items");
  const { data: fx } = useApi<Fx>("/api/fx");
  const rate = fx?.rate ?? null;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<StoreDraft | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const itemsByStore = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const item of items ?? []) {
      for (const sid of item.store_ids) {
        if (!map.has(sid)) map.set(sid, []);
        map.get(sid)!.push(item);
      }
    }
    return map;
  }, [items]);

  function openAdd() {
    setDraft({ ...EMPTY_DRAFT });
    setFormError(null);
  }

  function openEdit(store: Store) {
    setDraft({
      id: store.id,
      name: store.name,
      area: store.area ?? "",
      categories: store.categories.join(", "),
      hours_text: store.hours_text ?? "",
      latitude: store.latitude?.toString() ?? "",
      longitude: store.longitude?.toString() ?? "",
    });
    setFormError(null);
  }

  async function saveDraft() {
    if (!draft || !draft.name.trim()) return;
    setSaving(true);
    setFormError(null);
    const payload = {
      name: draft.name.trim(),
      area: draft.area.trim() || null,
      categories: draft.categories
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      hours_text: draft.hours_text.trim() || null,
      latitude: draft.latitude ? parseFloat(draft.latitude) : null,
      longitude: draft.longitude ? parseFloat(draft.longitude) : null,
    };
    try {
      if (draft.id) {
        await apiMutate(`/api/stores/${draft.id}`, "PATCH", payload);
      } else {
        await apiMutate("/api/stores", "POST", payload);
      }
      setDraft(null);
      refetch();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function deleteStore() {
    if (!draft?.id) return;
    await apiMutate(`/api/stores/${draft.id}`, "DELETE");
    setDraft(null);
    if (selectedId === draft.id) setSelectedId(null);
    refetch();
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Stores</h1>
          <p className="text-xs text-zinc-500">
            {stores ? `${stores.length} stores` : "…"} · Tokyo area
          </p>
        </div>
        <button className="btn-primary px-3" onClick={openAdd}>
          + Add
        </button>
      </header>

      {picking && (
        <div className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white">
          Tap the map to set the store location…{" "}
          <button
            className="underline"
            onClick={() => {
              setPicking(false);
            }}
          >
            cancel
          </button>
        </div>
      )}

      <MapView
        stores={stores ?? []}
        selectedId={selectedId}
        onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
        onMapClick={
          picking
            ? (lat, lng) => {
                setDraft((d) =>
                  d
                    ? { ...d, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }
                    : d
                );
                setPicking(false);
              }
            : null
        }
      />

      {loading && <p className="py-8 text-center text-sm text-zinc-500">Loading…</p>}
      {error && (
        <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <div className="space-y-2">
        {(stores ?? []).map((store) => {
          const selected = store.id === selectedId;
          const tagged = itemsByStore.get(store.id) ?? [];
          return (
            <article
              key={store.id}
              className={`card cursor-pointer p-3 transition-colors ${
                selected ? "border-rose-400 dark:border-rose-600" : ""
              }`}
              onClick={() => setSelectedId(selected ? null : store.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-medium leading-snug">{store.name}</h3>
                  {store.area && (
                    <p className="text-xs text-zinc-500">📍 {store.area}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="badge bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {tagged.length} item{tagged.length === 1 ? "" : "s"}
                  </span>
                  <button
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    aria-label={`Edit ${store.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(store);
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
              </div>

              {store.categories.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {store.categories.map((c) => (
                    <span
                      key={c}
                      className={`badge ${
                        CATEGORY_STYLES[c as Category] ??
                        "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {store.hours_text && (
                <p className="mt-1.5 text-xs text-zinc-500">🕒 {store.hours_text}</p>
              )}

              {selected && (
                <div className="mt-3 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  <h4 className="mb-1.5 text-xs font-semibold text-zinc-500">
                    Shortlist items here
                  </h4>
                  {tagged.length === 0 ? (
                    <p className="text-xs text-zinc-400">
                      No items tagged to this store yet.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {tagged.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <span className="min-w-0 truncate">
                            {item.priority === "must-have" && "⭐ "}
                            {item.name}
                            <span
                              className={`badge ml-1.5 ${STATUS_STYLES[item.status]}`}
                            >
                              {STATUS_LABELS[item.status]}
                            </span>
                          </span>
                          <Price
                            jpy={
                              item.status === "bought"
                                ? item.actual_price_jpy
                                : item.target_price_jpy
                            }
                            rate={rate}
                            className="shrink-0 text-xs"
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {draft && !picking && (
        <Modal
          title={draft.id ? "Edit store" : "Add store"}
          onClose={() => setDraft(null)}
        >
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="store-name">Name</label>
              <input
                id="store-name"
                className="input"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g. Super Potato (Akihabara)"
                autoFocus={!draft.id}
              />
            </div>
            <div>
              <label className="label" htmlFor="store-area">Area</label>
              <input
                id="store-area"
                className="input"
                value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value })}
                placeholder="e.g. Akihabara"
              />
            </div>
            <div>
              <label className="label" htmlFor="store-categories">
                Category tags (comma-separated)
              </label>
              <input
                id="store-categories"
                className="input"
                value={draft.categories}
                onChange={(e) => setDraft({ ...draft, categories: e.target.value })}
                placeholder="e.g. Retro Gaming, Watches"
              />
            </div>
            <div>
              <label className="label" htmlFor="store-hours">Opening hours</label>
              <input
                id="store-hours"
                className="input"
                value={draft.hours_text}
                onChange={(e) => setDraft({ ...draft, hours_text: e.target.value })}
                placeholder="e.g. Daily 10:00-20:00"
              />
            </div>
            <div>
              <span className="label">Location</span>
              <div className="flex items-center gap-2">
                <input
                  className="input"
                  type="number"
                  step="any"
                  value={draft.latitude}
                  onChange={(e) => setDraft({ ...draft, latitude: e.target.value })}
                  placeholder="Latitude"
                  aria-label="Latitude"
                />
                <input
                  className="input"
                  type="number"
                  step="any"
                  value={draft.longitude}
                  onChange={(e) => setDraft({ ...draft, longitude: e.target.value })}
                  placeholder="Longitude"
                  aria-label="Longitude"
                />
              </div>
              <button
                type="button"
                className="mt-2 text-xs font-medium text-rose-600 underline dark:text-rose-400"
                onClick={() => setPicking(true)}
              >
                📍 Pick location on the map
              </button>
            </div>

            {formError && (
              <p className="text-sm text-red-600 dark:text-red-400">{formError}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                className="btn-primary flex-1"
                disabled={saving || !draft.name.trim()}
                onClick={saveDraft}
              >
                {saving ? "Saving…" : draft.id ? "Save changes" : "Add store"}
              </button>
              {draft.id && (
                <button
                  className="btn-secondary text-red-600 dark:text-red-400"
                  onClick={() => {
                    if (confirm(`Delete "${draft.name}"?`)) deleteStore();
                  }}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
