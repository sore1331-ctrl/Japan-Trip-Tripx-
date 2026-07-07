import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Server-only Supabase client for route handlers. Prefers the service role
// key when available so RLS policies can be tightened without code changes.
export function supabaseServer(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables"
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
