import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("items")
    .select("*, item_places(place_id)")
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const items = data.map(({ item_places, ...item }) => ({
    ...item,
    place_ids: ((item_places ?? []) as { place_id: string }[]).map(
      (r) => r.place_id
    ),
  }));
  return Response.json(items);
}

export async function POST(req: NextRequest) {
  const { place_ids = [], ...fields } = await req.json();
  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from("items")
    .insert(fields)
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  if (Array.isArray(place_ids) && place_ids.length > 0) {
    const { error: joinError } = await supabase.from("item_places").insert(
      place_ids.map((place_id: string) => ({ item_id: data.id, place_id }))
    );
    if (joinError)
      return Response.json({ error: joinError.message }, { status: 500 });
  }

  return Response.json({ ...data, place_ids });
}
