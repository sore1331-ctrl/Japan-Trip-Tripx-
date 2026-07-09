import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET(req: NextRequest) {
  const trip = req.nextUrl.searchParams.get("trip");
  if (!trip) return Response.json({ error: "trip is required" }, { status: 400 });
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("itinerary_days")
    .select("*, day_places(place_id, position)")
    .eq("trip_id", trip)
    .order("date");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const days = data.map(({ day_places, ...day }) => ({
    ...day,
    place_ids: ((day_places ?? []) as { place_id: string; position: number }[])
      .sort((a, b) => a.position - b.position)
      .map((r) => r.place_id),
  }));
  return Response.json(days);
}

export async function POST(req: NextRequest) {
  const { place_ids = [], ...fields } = await req.json();
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("itinerary_days")
    .insert(fields)
    .select()
    .single();
  if (error) {
    const status = error.code === "23505" ? 409 : 500;
    const message =
      error.code === "23505"
        ? "That date is already on the itinerary"
        : error.message;
    return Response.json({ error: message }, { status });
  }

  if (Array.isArray(place_ids) && place_ids.length > 0) {
    const { error: joinError } = await supabase.from("day_places").insert(
      place_ids.map((place_id: string, i: number) => ({
        day_id: data.id,
        place_id,
        position: i,
      }))
    );
    if (joinError)
      return Response.json({ error: joinError.message }, { status: 500 });
  }

  return Response.json({ ...data, place_ids });
}
