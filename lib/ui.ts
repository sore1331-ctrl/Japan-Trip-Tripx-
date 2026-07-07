import type { Category, Priority, Status } from "./types";

export const CATEGORY_STYLES: Record<Category, string> = {
  Whisky:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  Sake: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  Watches:
    "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  "Retro Gaming":
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
};

export const STATUS_STYLES: Record<Status, string> = {
  want: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  bought:
    "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  skipped:
    "bg-zinc-100 text-zinc-500 line-through dark:bg-zinc-800 dark:text-zinc-500",
};

export const STATUS_LABELS: Record<Status, string> = {
  want: "Want",
  bought: "Bought",
  skipped: "Skipped",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  "must-have": "Must-have",
  "nice-to-have": "Nice-to-have",
};
