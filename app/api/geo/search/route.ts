import { NextRequest } from "next/server";

// Place search backed by OpenStreetMap's Nominatim geocoder (same data as
// the map). Proxied server-side so we can send a proper User-Agent, as the
// Nominatim usage policy requires. Pass lat/lon to bias results towards the
// area you're travelling in — matches elsewhere still come back, just lower.

export interface GeoSuggestion {
  name: string;
  area: string | null;
  description: string;
  latitude: number;
  longitude: number;
}

interface NominatimResult {
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  address?: Record<string, string>;
}

function pickArea(address: Record<string, string> | undefined): string | null {
  if (!address) return null;
  return (
    address.neighbourhood ??
    address.quarter ??
    address.suburb ??
    address.city_district ??
    address.city ??
    address.town ??
    address.village ??
    address.state ??
    null
  );
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) return Response.json([]);

  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    limit: "6",
    addressdetails: "1",
  });

  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lon = Number(req.nextUrl.searchParams.get("lon"));
  if (Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0)) {
    // ~1° box around the bias point; bounded=0 keeps it a preference, not a filter
    params.set(
      "viewbox",
      [lon - 0.5, lat + 0.5, lon + 0.5, lat - 0.5].map((n) => n.toFixed(4)).join(",")
    );
    params.set("bounded", "0");
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params}`,
      {
        headers: {
          "User-Agent": "trip-companion (personal travel planner)",
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return Response.json(
        { error: `Place search failed (${res.status})` },
        { status: 502 }
      );
    }
    const results = (await res.json()) as NominatimResult[];
    const suggestions: GeoSuggestion[] = results.map((r) => ({
      name: r.name || r.display_name.split(",")[0].trim(),
      area: pickArea(r.address),
      description: r.display_name,
      latitude: parseFloat(r.lat),
      longitude: parseFloat(r.lon),
    }));
    return Response.json(suggestions);
  } catch {
    return Response.json({ error: "Place search unavailable" }, { status: 502 });
  }
}
