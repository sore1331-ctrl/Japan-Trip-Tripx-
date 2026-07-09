"use client";

import { useState } from "react";
import { apiMutateJson, useApi } from "@/lib/hooks";
import { useTrip } from "@/components/TripProvider";
import type { AuthSession, AuthUser } from "@/lib/authClient";
import type { Trip } from "@/lib/types";

interface AuthResponse {
  session: AuthSession | null;
  user: AuthUser | null;
  needsConfirmation?: boolean;
}

/** Sign in (or continue as guest), pick a trip, then render the app —
 *  keyed by trip so everything refetches on switch. */
export default function TripGate({ children }: { children: React.ReactNode }) {
  const { tripId, ready, account, guest } = useTrip();
  if (!ready) return null;
  if (!account && !guest) return <AuthScreen />;
  if (!tripId) return <TripPicker />;
  return <div key={tripId}>{children}</div>;
}

function AuthScreen() {
  const { signIn, continueAsGuest } = useTrip();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signup") {
        const res = await apiMutateJson<AuthResponse>("/api/auth/signup", "POST", {
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.session && res.user) {
          signIn(res.session, res.user);
        } else {
          setNotice(
            "Almost there — confirm your email from your inbox, then sign in."
          );
          setMode("login");
        }
      } else {
        const res = await apiMutateJson<AuthResponse>("/api/auth/login", "POST", {
          email: email.trim(),
          password,
        });
        if (res.session && res.user) signIn(res.session, res.user);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const canSubmit =
    email.trim() &&
    password.length >= (mode === "signup" ? 8 : 1) &&
    (mode === "login" || name.trim());

  return (
    <div className="mx-auto max-w-md space-y-4 pt-6">
      <header className="space-y-1 text-center">
        <p className="text-4xl" aria-hidden>🧳</p>
        <h1 className="text-2xl font-bold">Trip Companion</h1>
        <p className="text-sm text-stone-500">
          Plan together — wishlist, places, itinerary and budget in one place.
        </p>
      </header>

      <div className="card space-y-3">
        <div className="flex gap-2">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              className={`chip flex-1 border ${
                mode === m
                  ? "border-orange-400/60 bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/25"
                  : "chip-glass"
              }`}
              onClick={() => setMode(m)}
            >
              {m === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        {mode === "signup" && (
          <div>
            <label className="label" htmlFor="auth-name">Your name</label>
            <input
              id="auth-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kacper"
            />
          </div>
        )}
        <div>
          <label className="label" htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>
        <div>
          <label className="label" htmlFor="auth-password">
            Password{mode === "signup" ? " (8+ characters)" : ""}
          </label>
          <input
            id="auth-password"
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canSubmit) submit();
            }}
          />
        </div>

        {notice && (
          <p className="text-sm text-green-700 dark:text-green-400">{notice}</p>
        )}
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        <button
          className="btn-primary w-full"
          disabled={busy || !canSubmit}
          onClick={submit}
        >
          {busy ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </div>

      <p className="text-center text-sm text-stone-500">
        Just tagging along?{" "}
        <button
          className="underline decoration-rose-400 underline-offset-2"
          onClick={continueAsGuest}
        >
          Continue as guest
        </button>{" "}
        <span className="text-stone-400">(join trips with a code)</span>
      </p>
    </div>
  );
}

function TripPicker() {
  const { memberName, setMemberName, selectTrip, account, guest, signOut } =
    useTrip();
  const { data: trips } = useApi<Trip[]>("/api/trips");

  const [name, setName] = useState(memberName || account?.name || "");
  const [newTripName, setNewTripName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const named = name.trim().length > 0;

  async function run(fn: () => Promise<Trip>) {
    if (!named) {
      setError("Add your name first — it shows who changed what.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setMemberName(name.trim());
      const trip = await fn();
      selectTrip(trip.id, trip.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4 pt-6">
      <header className="space-y-1 text-center">
        <p className="text-4xl" aria-hidden>🧳</p>
        <h1 className="text-2xl font-bold">Trip Companion</h1>
        <p className="text-sm text-stone-500">
          {account
            ? `Signed in as ${account.email}`
            : "Browsing as guest — join trips with a code"}
          {" · "}
          <button
            className="underline decoration-rose-400 underline-offset-2"
            onClick={signOut}
          >
            {account ? "sign out" : "sign in instead"}
          </button>
        </p>
      </header>

      <div className="card space-y-2">
        <label className="label" htmlFor="member-name">Your name</label>
        <input
          id="member-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Kacper"
          autoFocus={!name}
        />
      </div>

      {(trips ?? []).length > 0 && (
        <div className="card space-y-2">
          <h2 className="text-sm font-semibold">Your trips</h2>
          {trips!.map((t) => (
            <button
              key={t.id}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-orange-100/80 bg-[#fffaf3]/50 px-3 py-2.5 text-left transition-colors hover:border-orange-300 dark:border-white/10 dark:bg-orange-50/[0.04]"
              disabled={busy}
              onClick={() =>
                run(() =>
                  apiMutateJson<Trip>("/api/trips/join", "POST", {
                    code: t.join_code,
                    member: name.trim(),
                  })
                )
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{t.name}</span>
                <span className="text-xs text-stone-400">
                  {(t.members ?? []).map((m) => m.name).join(", ") || "no travellers yet"}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium text-rose-600 dark:text-rose-400">
                Open →
              </span>
            </button>
          ))}
        </div>
      )}

      {guest && (
        <p className="text-center text-xs text-stone-400">
          Trips you join as a guest live on this device only — create an
          account to see them anywhere.
        </p>
      )}

      <div className="card space-y-2">
        <h2 className="text-sm font-semibold">Start a new trip</h2>
        <div className="flex gap-2">
          <input
            className="input"
            value={newTripName}
            onChange={(e) => setNewTripName(e.target.value)}
            placeholder="e.g. Japan 2026, Roadtrip Italy…"
          />
          <button
            className="btn-primary shrink-0"
            disabled={busy || !newTripName.trim()}
            onClick={() =>
              run(() =>
                apiMutateJson<Trip>("/api/trips", "POST", {
                  name: newTripName.trim(),
                  member: name.trim(),
                })
              )
            }
          >
            Create
          </button>
        </div>
      </div>

      <div className="card space-y-2">
        <h2 className="text-sm font-semibold">Join with a code</h2>
        <p className="text-xs text-stone-500">
          Travelling with someone? Ask them for the 6-letter code from their
          trip screen.
        </p>
        <div className="flex gap-2">
          <input
            className="input font-mono uppercase tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={6}
          />
          <button
            className="btn-secondary shrink-0"
            disabled={busy || code.trim().length < 6}
            onClick={() =>
              run(() =>
                apiMutateJson<Trip>("/api/trips/join", "POST", {
                  code: code.trim(),
                  member: name.trim(),
                })
              )
            }
          >
            Join
          </button>
        </div>
      </div>

      {error && (
        <p className="text-center text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
