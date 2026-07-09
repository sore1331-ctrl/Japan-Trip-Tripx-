import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { getUserFromRequest } from "@/lib/serverAuth";

function makeJoinCode(): string {
  // No 0/O/1/I — codes get read out loud
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(
    { length: 6 },
    () => alphabet[Math.floor(Math.random() * alphabet.length)]
  ).join("");
}

// Signed-in travellers see the trips they're a member of; guests see
// none (they get in with a join code instead).
export async function GET(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) return Response.json([]);
  const supabase = supabaseServer();

  const { data: memberships, error: memberError } = await supabase
    .from("members")
    .select("trip_id")
    .eq("user_id", user.id);
  if (memberError)
    return Response.json({ error: memberError.message }, { status: 500 });
  const tripIds = (memberships ?? []).map((m) => m.trip_id);
  if (tripIds.length === 0) return Response.json([]);

  const { data, error } = await supabase
    .from("trips")
    .select("*, members(id, trip_id, name, user_id)")
    .in("id", tripIds)
    .order("created_at");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(req: NextRequest) {
  const { name, member } = await req.json();
  if (!name?.trim() || !member?.trim()) {
    return Response.json(
      { error: "Trip name and your name are both needed" },
      { status: 400 }
    );
  }
  const supabase = supabaseServer();

  // Retry once if the random code collides
  let trip = null;
  for (let attempt = 0; attempt < 2 && !trip; attempt++) {
    const { data, error } = await supabase
      .from("trips")
      .insert({ name: name.trim(), join_code: makeJoinCode() })
      .select()
      .single();
    if (error && error.code !== "23505")
      return Response.json({ error: error.message }, { status: 500 });
    trip = data;
  }
  if (!trip)
    return Response.json({ error: "Could not create the trip" }, { status: 500 });

  const user = await getUserFromRequest(req);
  const { error: memberError } = await supabase
    .from("members")
    .insert({ trip_id: trip.id, name: member.trim(), user_id: user?.id ?? null });
  if (memberError)
    return Response.json({ error: memberError.message }, { status: 500 });

  return Response.json(trip);
}
