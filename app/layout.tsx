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
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#eef0f9] text-zinc-900 antialiased dark:bg-[#0a0a13] dark:text-zinc-100">
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 md:pb-12 md:pt-20">
          {children}
        </main>
        <Nav />
      </body>
    </html>
  );
}
