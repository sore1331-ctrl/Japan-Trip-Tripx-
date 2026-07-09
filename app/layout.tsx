import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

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
    <html lang="en">
      <body className="min-h-screen bg-[#faf4ec] text-stone-800 antialiased dark:bg-[#140f0a] dark:text-stone-100">
        <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-4 md:pb-12 md:pt-24">
          {children}
        </main>
        <Nav />
      </body>
    </html>
  );
}
