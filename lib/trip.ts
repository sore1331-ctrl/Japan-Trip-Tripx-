export function daysBetween(a: string, b: string): number {
  return Math.round(
    (new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) /
      86400000
  );
}

/** "42 days to go" before the trip, "Day 3 of 15" during, done after. */
export function tripCountdown(
  start: string | null | undefined,
  end: string | null | undefined
): string | null {
  if (!start) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (today < start) {
    const d = daysBetween(today, start);
    return d === 1 ? "1 day to go ✈️" : `${d} days to go ✈️`;
  }
  if (end && today <= end)
    return `Day ${daysBetween(start, today) + 1} of ${daysBetween(start, end) + 1} 🌏`;
  if (end && today > end) return "Trip complete ✨";
  return null;
}
