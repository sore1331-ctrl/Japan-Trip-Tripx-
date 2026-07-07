import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("position")
    .order("created_at");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(req: NextRequest) {
  const fields = await req.json();
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("categories")
    .insert(fields)
    .select()
    .single();
  if (error) {
    const status = error.code === "23505" ? 409 : 500;
    const message =
      error.code === "23505"
        ? "A category with that name already exists"
        : error.message;
    return Response.json({ error: message }, { status });
  }
  return Response.json(data);
}
