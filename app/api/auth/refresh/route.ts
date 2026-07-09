import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { publicUser } from "@/lib/serverAuth";

export async function POST(req: NextRequest) {
  const { refresh_token } = await req.json();
  if (!refresh_token) {
    return Response.json({ error: "refresh_token is required" }, { status: 400 });
  }
  const supabase = supabaseServer();
  const { data, error } = await supabase.auth.refreshSession({ refresh_token });
  if (error || !data.session || !data.user) {
    return Response.json({ error: "Session expired — sign in again" }, { status: 401 });
  }
  return Response.json({ session: data.session, user: publicUser(data.user) });
}
