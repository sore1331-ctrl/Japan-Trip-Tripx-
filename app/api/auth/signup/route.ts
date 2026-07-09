import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { publicUser } from "@/lib/serverAuth";

export async function POST(req: NextRequest) {
  const { email, password, name } = await req.json();
  if (!email?.trim() || !password || !name?.trim()) {
    return Response.json(
      { error: "Name, email and password are all needed" },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return Response.json(
      { error: "Password needs at least 8 characters" },
      { status: 400 }
    );
  }
  const supabase = supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() } },
  });
  if (error) return Response.json({ error: error.message }, { status: 400 });

  // Depending on the project's auth settings, signup may require the
  // email to be confirmed before a session is issued.
  return Response.json({
    session: data.session,
    user: data.user ? publicUser(data.user) : null,
    needsConfirmation: !data.session,
  });
}
