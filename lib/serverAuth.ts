import type { NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabaseServer";

/** Resolve the signed-in user from a Bearer token, or null for guests. */
export async function getUserFromRequest(
  req: NextRequest
): Promise<User | null> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const supabase = supabaseServer();
    const { data, error } = await supabase.auth.getUser(header.slice(7));
    if (error) return null;
    return data.user;
  } catch {
    return null;
  }
}

export function publicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: (user.user_metadata?.name as string | undefined) ?? null,
  };
}
