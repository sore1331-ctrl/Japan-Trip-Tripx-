"use client";

import { useState } from "react";
import { apiMutateJson, useApi } from "@/lib/hooks";
import { useTrip } from "@/components/TripProvider";
import type { Trip } from "@/lib/types";

/** Shows the create/join screen until a trip is selected, then renders
 *  the app (keyed by trip so everything refetches on switch). */
export default function TripGate({ children }: { children: React.ReactNode }) {
  const { tripId, ready } = useTrip();
  if (!ready) return null;
  if (!tripId) return <TripPicker />;
  return <div key={tripId}>{children}</div>;
}

function TripPicker() {
  const { memberName, setMemberName, selectTrip } = useTrip();
  const { data: trips } = useApi<Trip[]>("/api/trips");

  const [name, setName] = useState(memberName);
  const [newTripName, setNewTripName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const named = name.trim().length > 0;

  async function run(fn: () => Promise<Trip>) {
    if (!named) {
      setError("Add your name first — it shows who changed what.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setMemberName(name.trim());
      const trip = await fn();
      selectTrip(trip.id, trip.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4 pt-6">
      <header className="space-y-1 text-center">
        <p className="text-4xl" aria-hidden>🧳</p>
        <h1 className="text-2xl font-bold">Trip Companion</h1>
        <p className="text-sm text-stone-500">
          Plan together — wishlist, places, itinerary and budget in one place.
        </p>
      </header>

      <div className="card space-y-2">
        <label className="label" htmlFor="member-name">Your name</label>
        <input
          id="member-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Kacper"
          autoFocus={!memberName}
        />
      </div>

      {(trips ?? []).length > 0 && (
        <div className="card space-y-2">
          <h2 className="text-sm font-semibold">Your trips</h2>
          {trips!.map((t) => (
            <button
              key={t.id}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-orange-100/80 bg-[#fffaf3]/50 px-3 py-2.5 text-left transition-colors hover:border-orange-300 dark:border-white/10 dark:bg-orange-50/[0.04]"
              disabled={busy}
              onClick={() =>
                run(() =>
                  apiMutateJson<Trip>("/api/trips/join", "POST", {
                    code: t.join_code,
                    member: name.trim(),
                  })
                )
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{t.name}</span>
                <span className="text-xs text-stone-400">
                  {(t.members ?? []).map((m) => m.name).join(", ") || "no travellers yet"}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium text-rose-600 dark:text-rose-400">
                Open →
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="card space-y-2">
        <h2 className="text-sm font-semibold">Start a new trip</h2>
        <div className="flex gap-2">
          <input
            className="input"
            value={newTripName}
            onChange={(e) => setNewTripName(e.target.value)}
            placeholder="e.g. Japan 2026, Roadtrip Italy…"
          />
          <button
            className="btn-primary shrink-0"
            disabled={busy || !newTripName.trim()}
            onClick={() =>
              run(() =>
                apiMutateJson<Trip>("/api/trips", "POST", {
                  name: newTripName.trim(),
                  member: name.trim(),
                })
              )
            }
          >
            Create
          </button>
        </div>
      </div>

      <div className="card space-y-2">
        <h2 className="text-sm font-semibold">Join with a code</h2>
        <p className="text-xs text-stone-500">
          Travelling with someone? Ask them for the 6-letter code from their
          trip screen.
        </p>
        <div className="flex gap-2">
          <input
            className="input font-mono uppercase tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={6}
          />
          <button
            className="btn-secondary shrink-0"
            disabled={busy || code.trim().length < 6}
            onClick={() =>
              run(() =>
                apiMutateJson<Trip>("/api/trips/join", "POST", {
                  code: code.trim(),
                  member: name.trim(),
                })
              )
            }
          >
            Join
          </button>
        </div>
      </div>

      {error && (
        <p className="text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
