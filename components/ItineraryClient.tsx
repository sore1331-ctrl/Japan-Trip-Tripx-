"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Modal from "@/components/Modal";
import type { MapPin } from "@/components/MapView";
import { apiMutate, useApi } from "@/lib/hooks";
import { dayColor, haversineKm, hopLabel } from "@/lib/geo";
import { tripCountdown } from "@/lib/trip";
import { DayType, ItineraryDay, Place, Trip } from "@/lib/types";
import { useTrip } from "@/components/TripProvider";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800 md:h-80 lg:h-full lg:min-h-96" />
  ),
});

function formatDayLong(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatShort(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const DAY_TYPE_STYLES: Record<DayType, string> = {
  free: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  planned:
    "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
};

export default function ItineraryClient() {
  const { tripId } = useTrip();
  const { data: days, loading, error, refetch } = useApi<ItineraryDay[]>(`/api/days?trip=${tripId}`);
  const { data: places } = useApi<Place[]>(`/api/places?trip=${tripId}`);
  const {
    data: trip,
    refetch: refetchSettings,
  } = useApi<Trip>(`/api/trips/${tripId}`);

  const [editing, setEditing] = useState<ItineraryDay | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [tripSettingsOpen, setTripSettingsOpen] = useState(false);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  // Active drag: which place is being moved and from which day
  const dragRef = useRef<{ placeId: string; fromDayId: string } | null>(null);
  const [dragging, setDragging] = useState(false);

  const placeById = useMemo(() => {
    const map = new Map<string, Place>();
    places?.forEach((p) => map.set(p.id, p));
    return map;
  }, [places]);

  const tripStart = trip?.trip_start ?? null;
  const tripEnd = trip?.trip_end ?? null;
  const countdown = tripCountdown(tripStart, tripEnd);

  // First date in the trip window without an itinerary entry yet,
  // used to pre-fill the date picker for new days.
  const nextFreeDate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const start = tripStart ?? today;
    const end = tripEnd ?? start;
    const taken = new Set((days ?? []).map((d) => d.date));
    const cursor = new Date(start + "T00:00:00");
    const endDate = new Date(end + "T00:00:00");
    while (cursor <= endDate) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!taken.has(iso)) return iso;
      cursor.setDate(cursor.getDate() + 1);
    }
    return start;
  }, [days, tripStart, tripEnd]);

  const tripSummary = useMemo(() => {
    const parts: string[] = [];
    if (tripStart && tripEnd)
      parts.push(`${formatShort(tripStart)} – ${formatShort(tripEnd)}`);
    else if (tripStart) parts.push(`from ${formatShort(tripStart)}`);
    if (trip?.based_in) parts.push(`based in ${trip.based_in}`);
    const buddies = trip?.members ?? [];
    if (buddies.length > 1)
      parts.push(`with ${buddies.map((m) => m.name).join(", ")}`);
    return parts.join(" · ");
  }, [tripStart, tripEnd, trip?.based_in, trip?.members]);

  // Numbered, day-coloured pins: selected day only, or every day at once
  const pins: MapPin[] = useMemo(() => {
    const source = (days ?? []).filter(
      (d) => !selectedDayId || d.id === selectedDayId
    );
    const result: MapPin[] = [];
    for (const day of source) {
      const idx = (days ?? []).findIndex((d) => d.id === day.id);
      day.place_ids.forEach((pid, i) => {
        const p = placeById.get(pid);
        if (!p || p.latitude == null || p.longitude == null) return;
        result.push({
          id: `${day.id}:${pid}`,
          name: `${p.name} — ${formatShort(day.date)}`,
          latitude: p.latitude,
          longitude: p.longitude,
          label: String(i + 1),
          color: dayColor(idx),
        });
      });
    }
    return result;
  }, [days, placeById, selectedDayId]);

  async function moveStop(
    fromDay: ItineraryDay,
    toDay: ItineraryDay,
    placeId: string,
    toIndex: number
  ) {
    if (fromDay.id === toDay.id) {
      const ids = fromDay.place_ids.filter((p) => p !== placeId);
      const fromIndex = fromDay.place_ids.indexOf(placeId);
      // Dropping below the original slot: account for the removal shift
      const insertAt = Math.max(
        0,
        Math.min(toIndex > fromIndex ? toIndex - 1 : toIndex, ids.length)
      );
      ids.splice(insertAt, 0, placeId);
      await apiMutate(`/api/days/${fromDay.id}`, "PATCH", { place_ids: ids });
    } else {
      if (toDay.place_ids.includes(placeId)) return;
      const fromIds = fromDay.place_ids.filter((p) => p !== placeId);
      const toIds = [...toDay.place_ids];
      toIds.splice(Math.min(toIndex, toIds.length), 0, placeId);
      await apiMutate(`/api/days/${fromDay.id}`, "PATCH", { place_ids: fromIds });
      await apiMutate(`/api/days/${toDay.id}`, "PATCH", { place_ids: toIds });
    }
    refetch();
  }

  async function nudgeStop(day: ItineraryDay, index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= day.place_ids.length) return;
    const ids = [...day.place_ids];
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await apiMutate(`/api/days/${day.id}`, "PATCH", { place_ids: ids });
    refetch();
  }

  function handleDrop(toDay: ItineraryDay, toIndex: number) {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (!drag) return;
    const fromDay = (days ?? []).find((d) => d.id === drag.fromDayId);
    if (fromDay) moveStop(fromDay, toDay, drag.placeId, toIndex);
  }

  const hasDays = !loading && !error && (days ?? []).length > 0;

  return (
    <div className="space-y-4">
      {/* Cover photo hero */}
      {trip?.cover_url && (
        <div className="relative -mx-4 -mt-4 h-40 overflow-hidden md:mx-0 md:mt-0 md:h-52 md:rounded-3xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={trip.cover_url}
            alt="Trip cover"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
          {countdown && (
            <span className="absolute bottom-3 left-4 rounded-full bg-white/20 px-3 py-1 text-sm font-semibold text-white shadow backdrop-blur-md">
              {countdown}
            </span>
          )}
        </div>
      )}

      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            {trip?.name ?? "Itinerary"}
            {countdown && !trip?.cover_url && (
              <span className="rounded-full bg-gradient-to-br from-orange-500/15 to-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {countdown}
              </span>
            )}
          </h1>
          <button
            className="text-left text-xs text-stone-500 underline-offset-2 hover:underline"
            onClick={() => setTripSettingsOpen(true)}
            title="Edit trip dates, home base and cover photo"
          >
            {trip ? tripSummary || "Set your trip dates & home base" : "…"}
            <span className="ml-1" aria-hidden>✎</span>
          </button>
        </div>
        <button
          className="btn-primary px-3"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          + Add day
        </button>
      </header>

      {loading && <p className="py-8 text-center text-sm text-stone-500">Loading…</p>}
      {error && (
        <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {/* Guided empty state */}
      {!loading && !error && (days ?? []).length === 0 && (
        <div className="card space-y-4 py-8 text-center">
          <p className="text-3xl" aria-hidden>🗺️</p>
          <h2 className="text-base font-semibold">Let&apos;s plan this trip</h2>
          <ol className="mx-auto max-w-sm space-y-2 text-left text-sm text-stone-600 dark:text-stone-300">
            <li>
              <strong>1.</strong>{" "}
              {tripStart ? (
                <>Trip dates are set ✓</>
              ) : (
                <button
                  className="underline decoration-rose-400 underline-offset-2"
                  onClick={() => setTripSettingsOpen(true)}
                >
                  Set your trip dates &amp; where you&apos;re based
                </button>
              )}
            </li>
            <li>
              <strong>2.</strong>{" "}
              {(places ?? []).length > 0 ? (
                <>You have {places!.length} places saved ✓</>
              ) : (
                <Link
                  href="/places"
                  className="underline decoration-rose-400 underline-offset-2"
                >
                  Save a few places you want to visit
                </Link>
              )}
            </li>
            <li>
              <strong>3.</strong> Add your first day and attach places to it.
            </li>
          </ol>
          <button
            className="btn-primary mx-auto"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Add your first day
          </button>
        </div>
      )}

      {hasDays && (
        <div className="lg:grid lg:grid-cols-[4fr_6fr] lg:items-start lg:gap-4">
          {/* Split map with numbered, day-coloured pins */}
          <div className="lg:sticky lg:top-20">
            <MapView
              places={places ?? []}
              pins={pins}
              selectedId={selectedPlaceId}
              onSelect={(id) =>
                setSelectedPlaceId(id === selectedPlaceId ? null : id)
              }
            />
            {selectedDayId && (
              <button
                className="mt-2 text-xs font-medium text-rose-600 underline dark:text-rose-400"
                onClick={() => setSelectedDayId(null)}
              >
                Show every day on the map
              </button>
            )}
          </div>

          {/* Timeline */}
          <div className="relative mt-4 space-y-4 pl-6 lg:mt-0">
            <span
              className="absolute bottom-4 left-[7px] top-4 w-0.5 rounded-full bg-gradient-to-b from-orange-300/70 via-rose-300/60 to-amber-300/70 dark:from-orange-500/30 dark:via-rose-500/25 dark:to-amber-500/30"
              aria-hidden
            />
            {(days ?? []).map((day, dayIdx) => {
              const color = dayColor(dayIdx);
              const selected = day.id === selectedDayId;
              return (
                <section key={day.id} className="relative">
                  <span
                    className="absolute -left-6 top-5 h-4 w-4 rounded-full border-2 border-white shadow dark:border-stone-900"
                    style={{ backgroundColor: color }}
                    aria-hidden
                  />
                  <article
                    className={`card space-y-2 p-3 transition-colors ${
                      selected ? "border-orange-400 dark:border-orange-500/60" : ""
                    } ${dragging ? "border-dashed" : ""}`}
                    onClick={() => setSelectedDayId(selected ? null : day.id)}
                    onDragOver={(e) => {
                      if (dragRef.current) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.stopPropagation();
                      handleDrop(day, day.place_ids.length);
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-medium">{formatDayLong(day.date)}</h3>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className={`badge ${DAY_TYPE_STYLES[day.day_type]}`}>
                          {day.day_type === "free" ? "free day" : "planned"}
                        </span>
                        <button
                          className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                          aria-label={`Edit ${formatDayLong(day.date)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(day);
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
                    </div>

                    {day.place_ids.length > 0 && (
                      <ol className="space-y-0.5">
                        {day.place_ids.map((pid, i) => {
                          const place = placeById.get(pid);
                          const prev =
                            i > 0 ? placeById.get(day.place_ids[i - 1]) : null;
                          const hop =
                            prev &&
                            prev.latitude != null &&
                            prev.longitude != null &&
                            place?.latitude != null &&
                            place?.longitude != null
                              ? hopLabel(
                                  haversineKm(
                                    prev.latitude,
                                    prev.longitude,
                                    place.latitude,
                                    place.longitude
                                  )
                                )
                              : null;
                          return (
                            <li key={pid}>
                              {hop && (
                                <p className="ml-[9px] border-l-2 border-dotted border-stone-300 py-0.5 pl-4 text-[11px] text-stone-400 dark:border-stone-600">
                                  {hop}
                                </p>
                              )}
                              <div
                                draggable
                                onDragStart={(e) => {
                                  dragRef.current = {
                                    placeId: pid,
                                    fromDayId: day.id,
                                  };
                                  setDragging(true);
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={() => {
                                  dragRef.current = null;
                                  setDragging(false);
                                }}
                                onDragOver={(e) => {
                                  if (dragRef.current) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }
                                }}
                                onDrop={(e) => {
                                  e.stopPropagation();
                                  handleDrop(day, i);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="group flex cursor-grab items-center gap-2 rounded-xl px-1 py-1 hover:bg-orange-500/5 active:cursor-grabbing"
                              >
                                <span
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ backgroundColor: color }}
                                >
                                  {i + 1}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm">
                                  {place?.name ?? "…"}
                                  {place?.area && (
                                    <span className="ml-1.5 text-xs text-stone-400">
                                      {place.area}
                                    </span>
                                  )}
                                </span>
                                <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                                  <button
                                    className="rounded-full px-1 text-stone-400 hover:text-stone-700 disabled:opacity-30 dark:hover:text-stone-200"
                                    aria-label="Move up"
                                    disabled={i === 0}
                                    onClick={() => nudgeStop(day, i, -1)}
                                  >
                                    ▲
                                  </button>
                                  <button
                                    className="rounded-full px-1 text-stone-400 hover:text-stone-700 disabled:opacity-30 dark:hover:text-stone-200"
                                    aria-label="Move down"
                                    disabled={i === day.place_ids.length - 1}
                                    onClick={() => nudgeStop(day, i, 1)}
                                  >
                                    ▼
                                  </button>
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}

                    {day.notes ? (
                      <p className="whitespace-pre-wrap text-sm text-stone-600 dark:text-stone-300">
                        {day.notes}
                      </p>
                    ) : (
                      day.place_ids.length === 0 && (
                        <p className="text-xs text-stone-400">
                          Nothing planned — tap ✎ to add places or notes
                          {dragging ? ", or drop a stop here." : "."}
                        </p>
                      )
                    )}
                  </article>
                </section>
              );
            })}
            <p className="text-[11px] text-stone-400">
              Drag stops to reorder them or move them to another day. Times are
              rough straight-line estimates.
            </p>
          </div>
        </div>
      )}

      {formOpen && (
        <DayForm
          day={editing}
          places={places ?? []}
          defaultDate={nextFreeDate}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSaved={() => {
            setFormOpen(false);
            setEditing(null);
            refetch();
          }}
        />
      )}

      {tripSettingsOpen && trip && (
        <TripSettingsForm
          trip={trip}
          onClose={() => setTripSettingsOpen(false)}
          onSaved={() => {
            setTripSettingsOpen(false);
            refetchSettings();
          }}
        />
      )}
    </div>
  );
}

function TripSettingsForm({
  trip,
  onClose,
  onSaved,
}: {
  trip: Trip;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start, setStart] = useState(trip.trip_start ?? "");
  const [end, setEnd] = useState(trip.trip_end ?? "");
  const [homeBase, setHomeBase] = useState(trip.based_in ?? "");
  const [coverUrl, setCoverUrl] = useState(trip.cover_url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rangeInvalid = !!start && !!end && end < start;

  async function save() {
    if (rangeInvalid) return;
    setSaving(true);
    setError(null);
    try {
      await apiMutate(`/api/trips/${trip.id}`, "PATCH", {
        trip_start: start || null,
        trip_end: end || null,
        based_in: homeBase.trim() || null,
        cover_url: coverUrl.trim() || null,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
      setSaving(false);
    }
  }

  return (
    <Modal title="Trip settings" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="trip-start">First day</label>
            <input
              id="trip-start"
              className="input"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="trip-end">Last day</label>
            <input
              id="trip-end"
              className="input"
              type="date"
              value={end}
              min={start || undefined}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
        </div>
        {rangeInvalid && (
          <p className="text-sm text-red-600 dark:text-red-400">
            The last day is before the first day.
          </p>
        )}

        <div>
          <label className="label" htmlFor="trip-base">Based at</label>
          <input
            id="trip-base"
            className="input"
            value={homeBase}
            onChange={(e) => setHomeBase(e.target.value)}
            placeholder="e.g. Shinjuku, Hotel Gracery, Airbnb in Chiba…"
          />
          <p className="mt-1 text-xs text-stone-400">
            Where you&apos;re staying — shown on the itinerary header.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="trip-cover">Cover photo URL</label>
          <input
            id="trip-cover"
            className="input"
            type="url"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
            placeholder="https://… (paste any image link)"
          />
          {coverUrl.trim() && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl.trim()}
              alt="Cover preview"
              className="mt-2 h-24 w-full rounded-2xl object-cover"
            />
          )}
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <button
          className="btn-primary w-full"
          disabled={saving || rangeInvalid}
          onClick={save}
        >
          {saving ? "Saving…" : "Save trip settings"}
        </button>
      </div>
    </Modal>
  );
}

function DayForm({
  day,
  places,
  defaultDate,
  onClose,
  onSaved,
}: {
  day: ItineraryDay | null;
  places: Place[];
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { tripId } = useTrip();
  const [date, setDate] = useState(day?.date ?? defaultDate);
  const [dayType, setDayType] = useState<DayType>(day?.day_type ?? "free");
  const [notes, setNotes] = useState(day?.notes ?? "");
  const [placeIds, setPlaceIds] = useState<string[]>(day?.place_ids ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePlace(id: string) {
    setPlaceIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  }

  async function save() {
    if (!date) return;
    setSaving(true);
    setError(null);
    const payload = {
      date,
      day_type: dayType,
      notes: notes.trim() || null,
      place_ids: placeIds,
    };
    try {
      if (day) {
        await apiMutate(`/api/days/${day.id}`, "PATCH", payload);
      } else {
        await apiMutate("/api/days", "POST", { ...payload, trip_id: tripId });
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
      setSaving(false);
    }
  }

  async function remove() {
    if (!day) return;
    await apiMutate(`/api/days/${day.id}`, "DELETE");
    onSaved();
  }

  return (
    <Modal title={day ? formatDayLong(day.date) : "Add day"} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="day-date">Date</label>
            <input
              id="day-date"
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <span className="label">Type</span>
            <div className="flex gap-2">
              {(["free", "planned"] as DayType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDayType(t)}
                  className={`chip flex-1 border ${
                    dayType === t
                      ? "border-orange-400/70 bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:border-orange-400/40 dark:text-rose-300"
                      : "border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
                  }`}
                >
                  {t === "free" ? "Free" : "Planned"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="label">Places for this day</span>
          {places.length === 0 ? (
            <p className="text-sm text-stone-500">
              No places yet — add some on the Places tab.
            </p>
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
          <label className="label" htmlFor="day-notes">Notes / rough plan</label>
          <textarea
            id="day-notes"
            className="input min-h-28"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Morning: … Afternoon: … Evening: …"
          />
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center gap-2 pt-1">
          <button
            className="btn-primary flex-1"
            disabled={saving || !date}
            onClick={save}
          >
            {saving ? "Saving…" : day ? "Save changes" : "Add day"}
          </button>
          {day && (
            <button
              className="btn-secondary text-red-600 dark:text-red-400"
              onClick={() => {
                if (confirm(`Remove ${formatDayLong(day.date)} from the itinerary?`))
                  remove();
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
