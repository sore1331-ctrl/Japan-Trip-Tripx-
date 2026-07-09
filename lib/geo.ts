// Straight-line distance between two coordinates, in km
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Rough hop description between consecutive stops: distance plus an
 *  estimated time — walking pace under 2.5 km, transit above. */
export function hopLabel(km: number): string {
  const dist = km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  if (km < 2.5) {
    const mins = Math.max(2, Math.round((km / 4.5) * 60));
    return `${dist} · ~${mins} min walk`;
  }
  const mins = Math.max(8, Math.round((km / 25) * 60) + 8);
  return `${dist} · ~${mins} min transit`;
}

// Warm hue per itinerary day, cycled by day index (map pins + timeline dots)
export const DAY_COLORS = [
  "#f97316", // orange
  "#e11d48", // rose
  "#d97706", // amber
  "#db2777", // pink
  "#65a30d", // lime
  "#0d9488", // teal
  "#7c3aed", // violet
  "#0284c7", // sky
];

export function dayColor(index: number): string {
  return DAY_COLORS[index % DAY_COLORS.length];
}
