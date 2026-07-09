"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

interface TripState {
  /** Current trip — null means the traveller hasn't picked one yet */
  tripId: string | null;
  tripName: string | null;
  /** The traveller's own name, shared across trips */
  memberName: string;
  /** False until localStorage has been read (avoids hydration flicker) */
  ready: boolean;
  selectTrip: (id: string, name: string) => void;
  setMemberName: (name: string) => void;
  /** Clear the current trip and return to the create/join screen */
  leaveTrip: () => void;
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
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTripId(localStorage.getItem("trip_id"));
    setTripName(localStorage.getItem("trip_name"));
    setMemberNameState(localStorage.getItem("member_name") ?? "");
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

  return (
    <TripContext.Provider
      value={{
        tripId,
        tripName,
        memberName,
        ready,
        selectTrip,
        setMemberName,
        leaveTrip,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}
