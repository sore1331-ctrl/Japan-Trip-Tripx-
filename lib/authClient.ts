"use client";

// Client-side session handling for the account system. Sessions come
// from our /api/auth routes (which wrap Supabase Auth) and live in
// localStorage; the access token is auto-refreshed shortly before it
// expires.

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
  user: AuthUser;
}

const KEY = "auth_session";

export function getSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(
  session: { access_token: string; refresh_token: string; expires_at?: number },
  user: AuthUser
): AuthSession {
  const stored: AuthSession = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
    user,
  };
  localStorage.setItem(KEY, JSON.stringify(stored));
  return stored;
}

export function clearSession() {
  localStorage.removeItem(KEY);
}

let refreshing: Promise<AuthSession | null> | null = null;

/** Valid access token, refreshing it first when it's about to expire. */
export async function getAccessToken(): Promise<string | null> {
  const session = getSession();
  if (!session) return null;
  if (session.expires_at - Date.now() / 1000 > 60) return session.access_token;

  refreshing ??= (async () => {
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      if (!res.ok) {
        clearSession();
        return null;
      }
      const data = await res.json();
      return saveSession(data.session, data.user);
    } catch {
      return session; // network hiccup — try the old token
    } finally {
      refreshing = null;
    }
  })();
  const fresh = await refreshing;
  return fresh?.access_token ?? null;
}

export async function authHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined") return {};
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
