"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AuthSession,
  AuthUser,
  clearSession,
  getSession,
  saveSession,
} from "@/lib/authClient";

interface TripState {
  /** Current trip — null means the traveller hasn't picked one yet */
  tripId: string | null;
  tripName: string | null;
  /** The traveller's own name, shared across trips */
  memberName: string;
  /** Signed-in account, or null */
  account: AuthUser | null;
  /** True when using the app without an account (join-code only) */
  guest: boolean;
  /** False until localStorage has been read (avoids hydration flicker) */
  ready: boolean;
  selectTrip: (id: string, name: string) => void;
  setMemberName: (name: string) => void;
  /** Clear the current trip and return to the trip picker */
  leaveTrip: () => void;
  signIn: (
    session: { access_token: string; refresh_token: string; expires_at?: number },
    user: AuthUser
  ) => void;
  signOut: () => void;
  continueAsGuest: () => void;
}

const TripContext = createContext<TripState | null>(null);

export function useTrip(): TripState {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error("useTrip must be used inside <TripProvider>");
  return ctx;
}

export default function TripProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [tripId, setTripId] = useState<string | null>(null);
  const [tripName, setTripName] = useState<string | null>(null);
  const [memberName, setMemberNameState] = useState("");
  const [account, setAccount] = useState<AuthUser | null>(null);
  const [guest, setGuest] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTripId(localStorage.getItem("trip_id"));
    setTripName(localStorage.getItem("trip_name"));
    setMemberNameState(localStorage.getItem("member_name") ?? "");
    setAccount(getSession()?.user ?? null);
    // Anyone already using the app before accounts existed stays a guest
    setGuest(
      localStorage.getItem("guest_mode") === "1" ||
        (!getSession() && !!localStorage.getItem("trip_id"))
    );
    setReady(true);
  }, []);

  const selectTrip = useCallback((id: string, name: string) => {
    localStorage.setItem("trip_id", id);
    localStorage.setItem("trip_name", name);
    setTripId(id);
    setTripName(name);
  }, []);

  const setMemberName = useCallback((name: string) => {
    localStorage.setItem("member_name", name);
    setMemberNameState(name);
  }, []);

  const leaveTrip = useCallback(() => {
    localStorage.removeItem("trip_id");
    localStorage.removeItem("trip_name");
    setTripId(null);
    setTripName(null);
  }, []);

  const signIn = useCallback<TripState["signIn"]>((session, user) => {
    const stored: AuthSession = saveSession(session, user);
    localStorage.removeItem("guest_mode");
    setAccount(stored.user);
    setGuest(false);
    if (user.name && !localStorage.getItem("member_name")) {
      localStorage.setItem("member_name", user.name);
      setMemberNameState(user.name);
    }
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    localStorage.removeItem("guest_mode");
    localStorage.removeItem("trip_id");
    localStorage.removeItem("trip_name");
    setAccount(null);
    setGuest(false);
    setTripId(null);
    setTripName(null);
  }, []);

  const continueAsGuest = useCallback(() => {
    localStorage.setItem("guest_mode", "1");
    setGuest(true);
  }, []);

  return (
    <TripContext.Provider
      value={{
        tripId,
        tripName,
        memberName,
        account,
        guest,
        ready,
        selectTrip,
        setMemberName,
        leaveTrip,
        signIn,
        signOut,
        continueAsGuest,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}
