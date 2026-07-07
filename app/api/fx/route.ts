import { supabaseServer } from "@/lib/supabaseServer";

// Fallback rate (GBP per 1 JPY) if the FX API is unreachable and no manual
// override is set. Roughly ¥190 to the pound.
const FALLBACK_RATE = 0.00526;

export async function GET() {
  let liveRate: number | null = null;
  let date: string | null = null;

  try {
    // Frankfurter serves ECB reference rates for free, no API key needed.
    // The outbound fetch is cached by Next/Vercel for an hour so we don't
    // hammer the API on every page view.
    const res = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=JPY&symbols=GBP",
      { next: { revalidate: 3600 } }
    );
    if (res.ok) {
      const json = await res.json();
      if (typeof json?.rates?.GBP === "number") {
        liveRate = json.rates.GBP;
        date = json.date ?? null;
      }
    }
  } catch {
    // fall through to manual/fallback rate
  }

  let manual: number | null = null;
  try {
    const supabase = supabaseServer();
    const { data } = await supabase
      .from("settings")
      .select("manual_fx_rate")
      .eq("id", 1)
      .single();
    if (data?.manual_fx_rate != null) manual = Number(data.manual_fx_rate);
  } catch {
    // settings unavailable — use live/fallback rate
  }

  return Response.json({
    rate: manual ?? liveRate ?? FALLBACK_RATE,
    liveRate,
    isManual: manual != null,
    date,
  });
}
