import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { publicUser } from "@/lib/serverAuth";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  if (!email?.trim() || !password) {
    return Response.json(
      { error: "Email and password are both needed" },
      { status: 400 }
    );
  }
  const supabase = supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    const friendly = /confirm/i.test(error.message)
      ? "Confirm your email first — check your inbox"
      : "Wrong email or password";
    return Response.json({ error: friendly }, { status: 401 });
  }
  return Response.json({ session: data.session, user: publicUser(data.user) });
}
