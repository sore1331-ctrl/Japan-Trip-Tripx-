import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("trips")
    .select("*, members(id, trip_id, name, user_id)")
    .eq("id", id)
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

const ALLOWED_KEYS = [
  "name",
  "budget_gbp",
  "manual_fx_rate",
  "trip_start",
  "trip_end",
  "based_in",
  "cover_url",
] as const;

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();
  const fields: Record<string, unknown> = {};
  for (const key of ALLOWED_KEYS) {
    if (key in body) fields[key] = body[key];
  }
  if (Object.keys(fields).length === 0) {
    return Response.json({ error: "No valid fields" }, { status: 400 });
  }
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("trips")
    .update(fields)
    .eq("id", id)
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
