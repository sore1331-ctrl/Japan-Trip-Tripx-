import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET(req: NextRequest) {
  const trip = req.nextUrl.searchParams.get("trip");
  if (!trip) return Response.json({ error: "trip is required" }, { status: 400 });
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("trip_id", trip)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(req: NextRequest) {
  const fields = await req.json();
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("expenses")
    .insert(fields)
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
