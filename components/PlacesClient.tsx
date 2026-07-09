"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Modal from "@/components/Modal";
import Price from "@/components/Price";
import { apiMutate, useApi } from "@/lib/hooks";
import { Category, Fx, Item, ItineraryDay, Place } from "@/lib/types";
import { useTrip } from "@/components/TripProvider";
import type { GeoSuggestion } from "@/app/api/geo/search/route";
import { categoryBadge, categoryBadgeStyle, STATUS_LABELS, STATUS_STYLES } from "@/lib/ui";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800 md:h-80 lg:h-full lg:min-h-96" />
  ),
});

interface PlaceDraft {
  id: string | null;
  name: string;
  area: string;
  categories: string;
  hours_text: string;
  latitude: string;
  longitude: string;
  photo_url: string;
}

const EMPTY_DRAFT: PlaceDraft = {
  id: null,
  name: "",
  area: "",
  categories: "",
  hours_text: "",
  latitude: "",
  longitude: "",
  photo_url: "",
};

function formatDay(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export default function PlacesClient() {
  const { tripId } = useTrip();
  const { data: places, loading, error, refetch } = useApi<Place[]>(`/api/places?trip=${tripId}`);
  const { data: items } = useApi<Item[]>(`/api/items?trip=${tripId}`);
  const { data: days } = useApi<ItineraryDay[]>(`/api/days?trip=${tripId}`);
  const { data: categories } = useApi<Category[]>(`/api/categories?trip=${tripId}`);
  const { data: fx } = useApi<Fx>(`/api/fx?trip=${tripId}`);
  const rate = fx?.rate ?? null;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Name autocomplete (OpenStreetMap search)
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const suppressSearchRef = useRef(true);

  // Bias search results towards where the trip is: the centre of the
  // places already on the map (falls back to unbiased global search).
  const biasCenter = useMemo(() => {
    const located = (places ?? []).filter(
      (p) => p.latitude != null && p.longitude != null
    );
    if (located.length === 0) return null;
    return {
      lat: located.reduce((s, p) => s + p.latitude!, 0) / located.length,
      lon: located.reduce((s, p) => s + p.longitude!, 0) / located.length,
    };
  }, [places]);

  const query = draft?.name.trim() ?? "";
  useEffect(() => {
    if (suppressSearchRef.current || query.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query });
        if (biasCenter) {
          params.set("lat", biasCenter.lat.toFixed(4));
          params.set("lon", biasCenter.lon.toFixed(4));
        }
        const res = await fetch(`/api/geo/search?${params}`, {
          signal: controller.signal,
        });
        const data = res.ok ? await res.json() : [];
        setSuggestions(Array.isArray(data) ? data : []);
      } catch {
        // aborted or offline — just show no suggestions
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, biasCenter]);

  function applySuggestion(s: GeoSuggestion) {
    suppressSearchRef.current = true;
    setSuggestions([]);
    setDraft((d) =>
      d
        ? {
            ...d,
            name: s.name,
            area: d.area || (s.area ?? ""),
            latitude: s.latitude.toFixed(6),
            longitude: s.longitude.toFixed(6),
          }
        : d
    );
    // Best-effort cover photo from Wikipedia; only fills an empty field
    fetch(`/api/geo/photo?q=${encodeURIComponent(s.name)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { url?: string | null } | null) => {
        if (data?.url)
          setDraft((d) =>
            d && d.name === s.name && !d.photo_url
              ? { ...d, photo_url: data.url! }
              : d
          );
      })
      .catch(() => {});
  }

  const categoryColorByName = useMemo(() => {
    const map = new Map<string, string>();
    categories?.forEach((c) => map.set(c.name.toLowerCase(), c.color));
    return map;
  }, [categories]);

  const itemsByPlace = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const item of items ?? []) {
      for (const pid of item.place_ids) {
        if (!map.has(pid)) map.set(pid, []);
        map.get(pid)!.push(item);
      }
    }
    return map;
  }, [items]);

  const daysByPlace = useMemo(() => {
    const map = new Map<string, ItineraryDay[]>();
    for (const day of days ?? []) {
      for (const pid of day.place_ids) {
        if (!map.has(pid)) map.set(pid, []);
        map.get(pid)!.push(day);
      }
    }
    return map;
  }, [days]);

  function openAdd() {
    suppressSearchRef.current = false;
    setSuggestions([]);
    setDraft({ ...EMPTY_DRAFT });
    setFormError(null);
  }

  function openEdit(place: Place) {
    // Don't search on the prefilled name; resume once the user types
    suppressSearchRef.current = true;
    setSuggestions([]);
    setDraft({
      id: place.id,
      name: place.name,
      area: place.area ?? "",
      categories: place.categories.join(", "),
      hours_text: place.hours_text ?? "",
      latitude: place.latitude?.toString() ?? "",
      longitude: place.longitude?.toString() ?? "",
      photo_url: place.photo_url ?? "",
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
      photo_url: draft.photo_url.trim() || null,
    };
    try {
      if (draft.id) {
        await apiMutate(`/api/places/${draft.id}`, "PATCH", payload);
      } else {
        await apiMutate("/api/places", "POST", { ...payload, trip_id: tripId });
      }
      setDraft(null);
      refetch();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function deletePlace() {
    if (!draft?.id) return;
    await apiMutate(`/api/places/${draft.id}`, "DELETE");
    setDraft(null);
    if (selectedId === draft.id) setSelectedId(null);
    refetch();
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Places</h1>
          <p className="text-xs text-stone-500">
            {places ? `${places.length} places` : "…"} · shops & sights
          </p>
        </div>
        <button className="btn-primary px-3" onClick={openAdd}>
          + Add
        </button>
      </header>

      {picking && (
        <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-orange-500/25">
          Tap the map to set the location…{" "}
          <button className="underline" onClick={() => setPicking(false)}>
            cancel
          </button>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-4">
        <div className="lg:sticky lg:top-20">
          <MapView
            places={places ?? []}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
            onMapClick={
              picking
                ? (lat, lng) => {
                    setDraft((d) =>
                      d
                        ? {
                            ...d,
                            latitude: lat.toFixed(6),
                            longitude: lng.toFixed(6),
                          }
                        : d
                    );
                    setPicking(false);
                  }
                : null
            }
          />
        </div>

        <div className="mt-4 space-y-2 lg:mt-0">
          {loading && (
            <p className="py-8 text-center text-sm text-stone-500">Loading…</p>
          )}
          {error && (
            <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {!loading && !error && (places ?? []).length === 0 && (
            <div className="card space-y-3 py-8 text-center">
              <p className="text-3xl" aria-hidden>📍</p>
              <h2 className="text-base font-semibold">No places yet</h2>
              <p className="mx-auto max-w-xs text-sm text-stone-500">
                Tap <strong>+ Add</strong> and start typing a name — e.g.
                &ldquo;teamLab&rdquo; — and we&apos;ll find it, pin it on the map
                and grab a photo for you.
              </p>
              <button className="btn-primary mx-auto" onClick={openAdd}>
                + Add your first place
              </button>
            </div>
          )}
          {(places ?? []).map((place) => {
            const selected = place.id === selectedId;
            const tagged = itemsByPlace.get(place.id) ?? [];
            const onDays = daysByPlace.get(place.id) ?? [];
            return (
              <article
                key={place.id}
                className={`card cursor-pointer p-3 transition-colors ${
                  selected ? "border-orange-400 dark:border-orange-500/60" : ""
                }`}
                onClick={() => setSelectedId(selected ? null : place.id)}
              >
                {place.photo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={place.photo_url}
                    alt={place.name}
                    loading="lazy"
                    className="mb-2 h-28 w-full rounded-2xl object-cover"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-medium leading-snug">{place.name}</h3>
                    {place.area && (
                      <p className="text-xs text-stone-500">📍 {place.area}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {tagged.length > 0 && (
                      <span className="badge bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                        {tagged.length} item{tagged.length === 1 ? "" : "s"}
                      </span>
                    )}
                    {onDays.length > 0 && (
                      <span className="badge bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                        {onDays.length} day{onDays.length === 1 ? "" : "s"}
                      </span>
                    )}
                    <button
                      className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                      aria-label={`Edit ${place.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(place);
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

                {place.categories.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {place.categories.map((c) => (
                      <span
                        key={c}
                        className={`badge ${categoryBadge(
                          categoryColorByName.get(c.toLowerCase())
                        )}`}
                        style={categoryBadgeStyle(
                          categoryColorByName.get(c.toLowerCase())
                        )}
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {place.hours_text && (
                  <p className="mt-1.5 text-xs text-stone-500">
                    🕒 {place.hours_text}
                  </p>
                )}

                {selected && (
                  <div className="mt-3 space-y-3 border-t border-stone-100 pt-2 dark:border-stone-800">
                    <div>
                      <h4 className="mb-1.5 text-xs font-semibold text-stone-500">
                        Wishlist entries here
                      </h4>
                      {tagged.length === 0 ? (
                        <p className="text-xs text-stone-400">
                          Nothing tagged to this place yet.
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
                                  item.status === "done"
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
                    <div>
                      <h4 className="mb-1.5 text-xs font-semibold text-stone-500">
                        On the itinerary
                      </h4>
                      {onDays.length === 0 ? (
                        <p className="text-xs text-stone-400">
                          Not attached to any day yet — do it on the Itinerary tab.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {onDays.map((d) => (
                            <span
                              key={d.id}
                              className="badge bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            >
                              {formatDay(d.date)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {draft && !picking && (
        <Modal
          title={draft.id ? "Edit place" : "Add place"}
          onClose={() => setDraft(null)}
        >
          <div className="space-y-4">
            <div className="relative">
              <label className="label" htmlFor="place-name">Name</label>
              <input
                id="place-name"
                className="input"
                value={draft.name}
                onChange={(e) => {
                  suppressSearchRef.current = false;
                  setDraft({ ...draft, name: e.target.value });
                }}
                placeholder="Start typing — e.g. teamLab, Senso-ji…"
                autoFocus={!draft.id}
                autoComplete="off"
                role="combobox"
                aria-expanded={suggestions.length > 0}
                aria-controls="place-suggestions"
              />
              {searching && (
                <p className="mt-1 text-xs text-stone-400">Searching places…</p>
              )}
              {suggestions.length > 0 && (
                <ul
                  id="place-suggestions"
                  className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto rounded-2xl border border-orange-100/80 bg-[#fffaf3]/90 shadow-xl shadow-orange-900/10 backdrop-blur-2xl dark:border-white/10 dark:bg-stone-900/95"
                >
                  {suggestions.map((s, i) => (
                    <li key={`${s.latitude},${s.longitude},${i}`}>
                      <button
                        type="button"
                        className="w-full px-3 py-2 text-left text-sm hover:bg-orange-50 dark:hover:bg-orange-500/10"
                        onClick={() => applySuggestion(s)}
                      >
                        <span className="block font-medium">📍 {s.name}</span>
                        <span className="block truncate text-xs text-stone-500">
                          {s.description}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-[11px] text-stone-400">
                Picking a suggestion fills in the area and map location.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="place-area">Area</label>
              <input
                id="place-area"
                className="input"
                value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value })}
                placeholder="e.g. Asakusa"
              />
            </div>
            <div>
              <label className="label" htmlFor="place-categories">
                Tags (comma-separated)
              </label>
              <input
                id="place-categories"
                className="input"
                value={draft.categories}
                onChange={(e) => setDraft({ ...draft, categories: e.target.value })}
                placeholder="e.g. Sightseeing, Retro Gaming"
              />
            </div>
            <div>
              <label className="label" htmlFor="place-hours">Opening hours</label>
              <input
                id="place-hours"
                className="input"
                value={draft.hours_text}
                onChange={(e) => setDraft({ ...draft, hours_text: e.target.value })}
                placeholder="e.g. Daily 10:00-20:00"
              />
            </div>
            <div>
              <label className="label" htmlFor="place-photo">Photo URL</label>
              <input
                id="place-photo"
                className="input"
                type="url"
                value={draft.photo_url}
                onChange={(e) => setDraft({ ...draft, photo_url: e.target.value })}
                placeholder="Auto-filled from suggestions, or paste any image link"
              />
              {draft.photo_url.trim() && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draft.photo_url.trim()}
                  alt="Preview"
                  className="mt-2 h-24 w-full rounded-2xl object-cover"
                />
              )}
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
                {saving ? "Saving…" : draft.id ? "Save changes" : "Add place"}
              </button>
              {draft.id && (
                <button
                  className="btn-secondary text-red-600 dark:text-red-400"
                  onClick={() => {
                    if (confirm(`Delete "${draft.name}"?`)) deletePlace();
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
