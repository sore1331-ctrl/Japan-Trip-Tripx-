import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const { place_ids, ...fields } = await req.json();
  const supabase = supabaseServer();

  if (Object.keys(fields).length > 0) {
    const { error } = await supabase
      .from("itinerary_days")
      .update(fields)
      .eq("id", id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }

  if (Array.isArray(place_ids)) {
    const { error: delError } = await supabase
      .from("day_places")
      .delete()
      .eq("day_id", id);
    if (delError)
      return Response.json({ error: delError.message }, { status: 500 });
    if (place_ids.length > 0) {
      const { error: insError } = await supabase.from("day_places").insert(
        place_ids.map((place_id: string, i: number) => ({
          day_id: id,
          place_id,
          position: i,
        }))
      );
      if (insError)
        return Response.json({ error: insError.message }, { status: 500 });
    }
  }

  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = supabaseServer();
  const { error } = await supabase.from("itinerary_days").delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
