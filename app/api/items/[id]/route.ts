import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const { store_ids, ...fields } = await req.json();
  const supabase = supabaseServer();

  if (Object.keys(fields).length > 0) {
    const { error } = await supabase.from("items").update(fields).eq("id", id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }

  if (Array.isArray(store_ids)) {
    const { error: delError } = await supabase
      .from("item_stores")
      .delete()
      .eq("item_id", id);
    if (delError)
      return Response.json({ error: delError.message }, { status: 500 });
    if (store_ids.length > 0) {
      const { error: insError } = await supabase.from("item_stores").insert(
        store_ids.map((store_id: string) => ({ item_id: id, store_id }))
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
  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
