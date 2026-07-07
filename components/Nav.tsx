"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Wishlist", icon: "🎯" },
  { href: "/places", label: "Places", icon: "📍" },
  { href: "/budget", label: "Budget", icon: "💴" },
  { href: "/tax-free", label: "Tax-free", icon: "🧾" },
  { href: "/plan", label: "Itinerary", icon: "🗓️" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95 md:bottom-auto md:top-0 md:border-b md:border-t-0">
      <div className="mx-auto flex max-w-6xl items-stretch justify-around md:justify-start md:gap-1 md:px-4">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-1 flex-col items-center gap-0.5 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-[11px] font-medium transition-colors md:flex-none md:flex-row md:gap-1.5 md:rounded-lg md:px-3 md:py-2 md:pb-2 md:text-sm ${
                active
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <span className="text-lg leading-none md:text-base" aria-hidden>
                {tab.icon}
              </span>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
