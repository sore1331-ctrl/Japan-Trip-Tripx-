import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { getUserFromRequest } from "@/lib/serverAuth";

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

  const user = await getUserFromRequest(req);
  const name = member.trim();

  if (user) {
    // Already a member with this account?
    const { data: existing } = await supabase
      .from("members")
      .select("id")
      .eq("trip_id", trip.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existing) {
      // Link a same-named guest member to this account, else add a new one
      const { data: guest } = await supabase
        .from("members")
        .select("id")
        .eq("trip_id", trip.id)
        .eq("name", name)
        .is("user_id", null)
        .maybeSingle();
      const { error: memberError } = guest
        ? await supabase
            .from("members")
            .update({ user_id: user.id })
            .eq("id", guest.id)
        : await supabase
            .from("members")
            .insert({ trip_id: trip.id, name, user_id: user.id });
      if (memberError) {
        const message =
          memberError.code === "23505"
            ? "Someone on this trip already uses that name — pick another"
            : memberError.message;
        return Response.json({ error: message }, { status: 409 });
      }
    }
  } else {
    const { error: memberError } = await supabase
      .from("members")
      .upsert(
        { trip_id: trip.id, name },
        { onConflict: "trip_id,name", ignoreDuplicates: true }
      );
    if (memberError)
      return Response.json({ error: memberError.message }, { status: 500 });
  }

  return Response.json(trip);
}
