"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import { apiMutateJson, useApi } from "@/lib/hooks";
import { useTrip } from "@/components/TripProvider";
import type { Trip } from "@/lib/types";

export default function TripSwitcher({ onClose }: { onClose: () => void }) {
  const { tripId, memberName, selectTrip, leaveTrip, account, signOut } =
    useTrip();
  const { data: trips } = useApi<Trip[]>("/api/trips");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const current = (trips ?? []).find((t) => t.id === tripId);
  const others = (trips ?? []).filter((t) => t.id !== tripId);

  async function switchTo(trip: Trip) {
    setBusy(true);
    try {
      await apiMutateJson<Trip>("/api/trips/join", "POST", {
        code: trip.join_code,
        member: memberName,
      });
      selectTrip(trip.id, trip.name);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Your trip" onClose={onClose}>
      <div className="space-y-4">
        {current ? (
          <div className="space-y-3">
            <div>
              <h3 className="font-semibold">{current.name}</h3>
              {(current.members ?? []).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {current.members!.map((m) => (
                    <span
                      key={m.id}
                      className={`badge ${
                        m.name === memberName
                          ? "bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:text-rose-300"
                          : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                      }`}
                    >
                      {m.name === memberName ? `${m.name} (you)` : m.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-dashed border-orange-300/70 bg-orange-50/50 p-3 text-center dark:border-orange-400/30 dark:bg-orange-50/[0.04]">
              <p className="text-xs text-stone-500">
                Travelling together? Share this code — anyone who enters it
                joins this trip:
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[0.3em]">
                {current.join_code}
              </p>
              <button
                className="btn-secondary mt-2 px-3 py-1 text-xs"
                onClick={() => {
                  navigator.clipboard.writeText(current.join_code).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
              >
                {copied ? "Copied ✓" : "Copy code"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-stone-500">Loading trip…</p>
        )}

        {others.length > 0 && (
          <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
            <h3 className="text-sm font-semibold">Switch trip</h3>
            {others.map((t) => (
              <button
                key={t.id}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-orange-100/80 bg-[#fffaf3]/50 px-3 py-2.5 text-left transition-colors hover:border-orange-300 dark:border-white/10 dark:bg-orange-50/[0.04]"
                disabled={busy}
                onClick={() => switchTo(t)}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{t.name}</span>
                  <span className="text-xs text-stone-400">
                    {(t.members ?? []).map((m) => m.name).join(", ")}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-rose-600 dark:text-rose-400">
                  Open →
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          className="btn-secondary w-full"
          onClick={() => {
            leaveTrip();
            onClose();
          }}
        >
          + Start or join another trip
        </button>

        <p className="text-center text-xs text-stone-400">
          {account ? (
            <>
              Signed in as {account.email} ·{" "}
              <button
                className="underline"
                onClick={() => {
                  signOut();
                  onClose();
                }}
              >
                sign out
              </button>
            </>
          ) : (
            <>
              Browsing as guest ·{" "}
              <button
                className="underline"
                onClick={() => {
                  signOut();
                  onClose();
                }}
              >
                create an account
              </button>{" "}
              to keep your trips on every device
            </>
          )}
        </p>
      </div>
    </Modal>
  );
}
