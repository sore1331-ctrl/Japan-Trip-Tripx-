import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

// Join a trip by its share code (also used to re-open a known trip):
// adds the traveller as a member if they aren't one yet.
export async function POST(req: NextRequest) {
  const { code, member } = await req.json();
  if (!code?.trim() || !member?.trim()) {
    return Response.json(
      { error: "The trip code and your name are both needed" },
      { status: 400 }
    );
  }
  const supabase = supabaseServer();

  const { data: trip, error } = await supabase
    .from("trips")
    .select("*")
    .eq("join_code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!trip)
    return Response.json(
      { error: "No trip found for that code — double-check it" },
      { status: 404 }
    );

  const { error: memberError } = await supabase
    .from("members")
    .upsert(
      { trip_id: trip.id, name: member.trim() },
      { onConflict: "trip_id,name", ignoreDuplicates: true }
    );
  if (memberError)
    return Response.json({ error: memberError.message }, { status: 500 });

  return Response.json(trip);
}
