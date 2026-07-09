import type { CSSProperties } from "react";
import type { Status } from "./types";

// Preset palette keys a category can use. categories.color stores either
// one of these keys or a raw hex colour picked from the colour wheel.
export const CATEGORY_COLORS: Record<string, string> = {
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  violet:
    "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  emerald:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  rose: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  orange:
    "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  indigo:
    "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  teal: "bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300",
  lime: "bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300",
  zinc: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
};

// Solid swatch versions used in the category manager colour picker
export const CATEGORY_SWATCHES: Record<string, string> = {
  amber: "bg-amber-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  orange: "bg-orange-500",
  indigo: "bg-indigo-500",
  teal: "bg-teal-500",
  lime: "bg-lime-500",
  zinc: "bg-stone-500",
};

export function isHexColor(color: string | undefined): color is string {
  return !!color && color.startsWith("#");
}

export function categoryBadge(color: string | undefined): string {
  if (isHexColor(color)) return "badge-custom";
  return CATEGORY_COLORS[color ?? "zinc"] ?? CATEGORY_COLORS.zinc;
}

// Inline style companion to categoryBadge: hex colours are passed through
// a CSS variable that .badge-custom mixes into readable tint/text colours.
export function categoryBadgeStyle(
  color: string | undefined
): CSSProperties | undefined {
  return isHexColor(color) ? ({ "--cat": color } as CSSProperties) : undefined;
}

export const STATUS_STYLES: Record<Status, string> = {
  want: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  done: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  skipped:
    "bg-stone-100 text-stone-500 line-through dark:bg-stone-800 dark:text-stone-500",
};

export const STATUS_LABELS: Record<Status, string> = {
  want: "Want",
  done: "Done",
  skipped: "Skipped",
};
