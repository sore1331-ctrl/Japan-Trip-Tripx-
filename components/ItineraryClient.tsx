"use client";

import { useMemo, useState } from "react";
import Modal from "@/components/Modal";
import { apiMutate, useApi } from "@/lib/hooks";
import { DayType, ItineraryDay, Place } from "@/lib/types";

// Default trip window, used to pre-fill the date picker for new days
const TRIP_START = "2026-09-13";
const TRIP_END = "2026-09-27";

function formatDayLong(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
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

  const [editing, setEditing] = useState<ItineraryDay | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const placeName = useMemo(() => {
    const map = new Map<string, string>();
    places?.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [places]);

  const nextFreeDate = useMemo(() => {
    const taken = new Set((days ?? []).map((d) => d.date));
    const cursor = new Date(TRIP_START + "T00:00:00");
    const end = new Date(TRIP_END + "T00:00:00");
    while (cursor <= end) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!taken.has(iso)) return iso;
      cursor.setDate(cursor.getDate() + 1);
    }
    return TRIP_START;
  }, [days]);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Itinerary</h1>
          <p className="text-xs text-zinc-500">
            Trip: 13–27 Sep 2026 · based in Chiba
          </p>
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

      {loading && <p className="py-8 text-center text-sm text-zinc-500">Loading…</p>}
      {error && (
        <p className="py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      {!loading && !error && (days ?? []).length === 0 && (
        <div className="card py-10 text-center text-sm text-zinc-500">
          No days yet — add the dates you want to plan (or keep free).
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {(days ?? []).map((day) => (
          <article
            key={day.id}
            className="card cursor-pointer space-y-2 p-3 transition-colors hover:border-rose-300 dark:hover:border-rose-700"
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
              <p className="whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-300">
                {day.notes}
              </p>
            ) : (
              <p className="text-xs text-zinc-400">No notes yet — tap to plan.</p>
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
    </div>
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
                      ? "border-rose-600 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-500/10 dark:text-rose-300"
                      : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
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
            <p className="text-sm text-zinc-500">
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
                      ? "border-rose-600 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-500/10 dark:text-rose-300"
                      : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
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
