"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import TripSwitcher from "@/components/TripSwitcher";
import { useTrip } from "@/components/TripProvider";

const TABS = [
  { href: "/", label: "Wishlist", icon: "🎯" },
  { href: "/places", label: "Places", icon: "📍" },
  { href: "/budget", label: "Budget", icon: "💴" },
  { href: "/tax-free", label: "Tax-free", icon: "🧾" },
  { href: "/plan", label: "Itinerary", icon: "🗓️" },
];

export default function Nav() {
  const pathname = usePathname();
  const { tripId } = useTrip();
  const [switching, setSwitching] = useState(false);

  return (
    <nav className="glass-bar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-[2rem] md:inset-x-0 md:bottom-auto md:top-3 md:mx-auto md:w-fit md:rounded-full">
      <div className="flex items-stretch justify-around px-1.5 py-1.5 md:justify-start md:gap-1">
        {tripId && TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-3xl px-2 py-1.5 text-[11px] font-medium transition-all duration-200 ease-out active:scale-95 md:flex-none md:flex-row md:gap-1.5 md:rounded-full md:px-3.5 md:py-2 md:text-sm ${
                active
                  ? "bg-gradient-to-br from-orange-500/15 to-rose-500/15 text-rose-600 dark:text-rose-300"
                  : "text-stone-500 hover:bg-orange-500/5 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
              }`}
            >
              <span className="text-lg leading-none md:text-base" aria-hidden>
                {tab.icon}
              </span>
              {tab.label}
            </Link>
          );
        })}
        {tripId && (
          <button
            onClick={() => setSwitching(true)}
            title="Trip members, share code and switching"
            className="flex flex-col items-center gap-0.5 rounded-3xl px-2 py-1.5 text-[11px] font-medium text-stone-500 transition-all duration-200 ease-out hover:bg-orange-500/5 hover:text-stone-800 active:scale-95 md:flex-row md:gap-1.5 md:rounded-full md:px-3.5 md:py-2 md:text-sm dark:text-stone-400 dark:hover:text-stone-200"
          >
            <span className="text-lg leading-none md:text-base" aria-hidden>🧳</span>
            Trip
          </button>
        )}
        <ThemeToggle />
      </div>
      {switching && <TripSwitcher onClose={() => setSwitching(false)} />}
    </nav>
  );
}
