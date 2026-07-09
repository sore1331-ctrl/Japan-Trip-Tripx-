import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("settings")
    .select("*")
    .eq("id", 1)
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

const ALLOWED_KEYS = [
  "budget_gbp",
  "manual_fx_rate",
  "trip_start",
  "trip_end",
  "based_in",
  "cover_url",
] as const;

export async function PATCH(req: NextRequest) {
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
    .from("settings")
    .update(fields)
    .eq("id", 1)
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
