import { NextRequest } from "next/server";

// Best-effort photo lookup for a place via the Wikipedia API (free, no
// key). Returns { url: string | null } — a miss is normal, not an error.

interface WikiResponse {
  query?: {
    pages?: Record<string, { thumbnail?: { source?: string } }>;
  };
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return Response.json({ url: null });

  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: q,
    gsrlimit: "1",
    prop: "pageimages",
    piprop: "thumbnail",
    pithumbsize: "1000",
    format: "json",
  });

  try {
    const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
      headers: {
        "User-Agent": "trip-companion (personal travel planner)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return Response.json({ url: null });
    const data = (await res.json()) as WikiResponse;
    const pages = Object.values(data.query?.pages ?? {});
    return Response.json({ url: pages[0]?.thumbnail?.source ?? null });
  } catch {
    return Response.json({ url: null });
  }
}
