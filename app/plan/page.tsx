"use client";

import { useEffect, useState } from "react";
import { apiMutate, useApi } from "@/lib/hooks";
import type { Settings } from "@/lib/types";

const FREE_DAYS = [
  {
    date: "2026-09-14",
    label: "Monday 14 September",
    hint: "e.g. Akihabara morning (Yodobashi opens 9:30), Nakano Broadway afternoon…",
  },
  {
    date: "2026-09-15",
    label: "Tuesday 15 September",
    hint: "e.g. Shinjuku — Komehyo for watches, whisky shops around the station…",
  },
  {
    date: "2026-09-16",
    label: "Wednesday 16 September",
    hint: "e.g. Ginza / Yurakucho — Bic Camera, department store sake floors… (note: many Nakano shops close Wed)",
  },
];

export default function PlanPage() {
  const { data: settings, refetch } = useApi<Settings>("/api/settings");
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (settings?.day_plans) setPlans(settings.day_plans);
  }, [settings?.day_plans]);

  async function save() {
    setSaving(true);
    try {
      await apiMutate("/api/settings", "PATCH", { day_plans: plans });
      setDirty(false);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
      refetch();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Free days</h1>
          <p className="text-xs text-zinc-500">
            Trip: 13–27 Sep 2026 · shopping days 14–16, based in Chiba
          </p>
        </div>
        <button
          className="btn-primary px-3"
          onClick={save}
          disabled={saving || !dirty}
        >
          {saving ? "Saving…" : savedFlash ? "Saved ✓" : "Save"}
        </button>
      </header>

      {FREE_DAYS.map((day) => (
        <section key={day.date} className="card space-y-2">
          <h2 className="text-sm font-semibold">
            {day.label}
            <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              free day
            </span>
          </h2>
          <textarea
            className="input min-h-28"
            value={plans[day.date] ?? ""}
            placeholder={day.hint}
            onChange={(e) => {
              setPlans((p) => ({ ...p, [day.date]: e.target.value }));
              setDirty(true);
            }}
          />
        </section>
      ))}

      <p className="text-xs text-zinc-500">
        Tip: Chiba → Akihabara is ~40 min direct on the JR Sobu line; Shinjuku
        and Nakano are further, so group them on the same day.
      </p>
    </div>
  );
}
