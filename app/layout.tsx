import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import TripProvider from "@/components/TripProvider";
import TripGate from "@/components/TripGate";

export const metadata: Metadata = {
  title: "Trip Companion",
  description: "Wishlist, places, budget and itinerary for your trip",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf4ec" },
    { media: "(prefers-color-scheme: dark)", color: "#140f0a" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#faf4ec] text-stone-800 antialiased dark:bg-[#140f0a] dark:text-stone-100">
        {/* Apply the saved theme before first paint to avoid a flash.
            "auto" (or nothing saved) follows the device setting. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()",
          }}
        />
        <TripProvider>
          <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-4 md:pb-12 md:pt-24">
            <TripGate>{children}</TripGate>
          </main>
          <Nav />
        </TripProvider>
      </body>
    </html>
  );
}
