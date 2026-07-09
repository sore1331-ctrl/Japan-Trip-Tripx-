"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiMutate, useApi } from "@/lib/hooks";
import { DayType, ItineraryDay, Place, Settings } from "@/lib/types";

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
  const { data: days, loading, error, refetch } = useApi<ItineraryDay[]>("/api/days");
  const { data: places } = useApi<Place[]>("/api/places");
  const {
    data: settings,
    refetch: refetchSettings,
  } = useApi<Settings>("/api/settings");

  const [editing, setEditing] = useState<ItineraryDay | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [tripSettingsOpen, setTripSettingsOpen] = useState(false);

  const placeName = useMemo(() => {
    const map = new Map<string, string>();
    places?.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [places]);

  const tripStart = settings?.trip_start ?? null;
  const tripEnd = settings?.trip_end ?? null;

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
    if (settings?.based_in) parts.push(`based in ${settings.based_in}`);
    return parts.join(" · ");
  }, [tripStart, tripEnd, settings?.based_in]);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Itinerary</h1>
          <button
            className="text-left text-xs text-stone-500 underline-offset-2 hover:underline"
            onClick={() => setTripSettingsOpen(true)}
            title="Edit trip dates and home base"
          >
            {settings
              ? tripSummary || "Set your trip dates & home base"
              : "…"}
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
      {!loading && !error && (days ?? []).length === 0 && (
        <div className="card py-10 text-center text-sm text-stone-500">
          No days yet — add the dates you want to plan (or keep free).
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {(days ?? []).map((day) => (
          <article
            key={day.id}
            className="card cursor-pointer space-y-2 p-3 transition-colors hover:border-orange-300 dark:hover:border-orange-500/40"
            onClick={() => {
              setEditing(day);
              setFormOpen(true);
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-medium">{formatDayLong(day.date)}</h3>
              <span className={`badge shrink-0 ${DAY_TYPE_STYLES[day.day_type]}`}>
                {day.day_type === "free" ? "free day" : "planned"}
              </span>
            </div>
            {day.place_ids.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {day.place_ids.map((pid) => (
                  <span
                    key={pid}
                    className="badge bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    📍 {placeName.get(pid) ?? "…"}
                  </span>
                ))}
              </div>
            )}
            {day.notes ? (
              <p className="whitespace-pre-wrap text-sm text-stone-600 dark:text-stone-300">
                {day.notes}
              </p>
            ) : (
              <p className="text-xs text-stone-400">No notes yet — tap to plan.</p>
            )}
          </article>
        ))}
      </div>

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

      {tripSettingsOpen && settings && (
        <TripSettingsForm
          settings={settings}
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
  settings,
  onClose,
  onSaved,
}: {
  settings: Settings;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start, setStart] = useState(settings.trip_start ?? "");
  const [end, setEnd] = useState(settings.trip_end ?? "");
  const [homeBase, setHomeBase] = useState(settings.based_in ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rangeInvalid = !!start && !!end && end < start;

  async function save() {
    if (rangeInvalid) return;
    setSaving(true);
    setError(null);
    try {
      await apiMutate("/api/settings", "PATCH", {
        trip_start: start || null,
        trip_end: end || null,
        based_in: homeBase.trim() || null,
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
        await apiMutate("/api/days", "POST", payload);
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
