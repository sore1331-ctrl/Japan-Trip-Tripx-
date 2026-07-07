import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("items")
    .select("*, item_stores(store_id)")
    .order("created_at", { ascending: false });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const items = data.map(({ item_stores, ...item }) => ({
    ...item,
    store_ids: ((item_stores ?? []) as { store_id: string }[]).map(
      (r) => r.store_id
    ),
  }));
  return Response.json(items);
}

export async function POST(req: NextRequest) {
  const { store_ids = [], ...fields } = await req.json();
  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from("items")
    .insert(fields)
    .select()
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  if (Array.isArray(store_ids) && store_ids.length > 0) {
    const { error: joinError } = await supabase.from("item_stores").insert(
      store_ids.map((store_id: string) => ({ item_id: data.id, store_id }))
    );
    if (joinError)
      return Response.json({ error: joinError.message }, { status: 500 });
  }

  return Response.json({ ...data, store_ids });
}
