"use client";

import { useEffect, useState } from "react";

type Theme = "auto" | "light" | "dark";

const ICONS: Record<Theme, string> = { auto: "🌗", light: "☀️", dark: "🌙" };
const LABELS: Record<Theme, string> = { auto: "Auto", light: "Light", dark: "Dark" };
const NEXT: Record<Theme, Theme> = { auto: "light", light: "dark", dark: "auto" };

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "auto" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Cycles Auto → Light → Dark. Auto follows the device setting. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("auto");

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") setTheme(stored);
  }, []);

  // While in auto mode, follow live changes to the device setting
  useEffect(() => {
    if (theme !== "auto") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("auto");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  function cycle() {
    const next = NEXT[theme];
    setTheme(next);
    if (next === "auto") localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
    applyTheme(next);
  }

  return (
    <button
      onClick={cycle}
      title={`Theme: ${LABELS[theme]} — tap to change`}
      aria-label={`Theme: ${LABELS[theme]}. Tap to change`}
      className="flex flex-col items-center gap-0.5 rounded-3xl px-2 py-1.5 text-[11px] font-medium text-stone-500 transition-all duration-200 ease-out hover:bg-orange-500/5 hover:text-stone-800 active:scale-95 md:flex-row md:gap-1.5 md:rounded-full md:px-3.5 md:py-2 md:text-sm dark:text-stone-400 dark:hover:text-stone-200"
    >
      <span className="text-lg leading-none md:text-base" aria-hidden>
        {ICONS[theme]}
      </span>
      {LABELS[theme]}
    </button>
  );
}
