import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const fields = await req.json();
  const supabase = supabaseServer();
  const { error } = await supabase.from("categories").update(fields).eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = supabaseServer();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) {
    // 23503 = foreign key violation: category still used by items/expenses
    const status = error.code === "23503" ? 409 : 500;
    const message =
      error.code === "23503"
        ? "This category is still used by wishlist items or expenses — reassign them first"
        : error.message;
    return Response.json({ error: message }, { status });
  }
  return Response.json({ ok: true });
}
