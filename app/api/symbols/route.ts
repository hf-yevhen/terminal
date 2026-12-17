import { BINANCE_REST } from "@/lib/exchange/binance/endpoints";
import { parseExchangeInfo, type SymbolInfo } from "@/lib/exchange/binance/symbols";
import { weightTracker } from "@/lib/exchange/binance/weight";

// exchangeInfo changes rarely: keep the parsed universe for an hour (PRD §3, cache)
const TTL_MS = 60 * 60 * 1000;
let cache: { at: number; symbols: SymbolInfo[] } | null = null;

// Tracer scope: universe with tickSize only; 24h tickers join in ticket 07
export async function GET(request: Request) {
  const wanted = new URL(request.url).searchParams.get("symbol");
  const now = Date.now();

  if (!cache || now - cache.at > TTL_MS) {
    if (weightTracker.isBlocked(now)) {
      return Response.json({ error: "rate limited by Binance" }, {
        status: 429, headers: { "Retry-After": String(weightTracker.retryAfterSec(now)) },
      });
    }
    try {
      const upstream = await fetch(new URL("/fapi/v1/exchangeInfo", BINANCE_REST), { cache: "no-store" });
      weightTracker.record(upstream.headers, Date.now());
      if (upstream.status === 429 || upstream.status === 418) {
        const retryAfter = Number(upstream.headers.get("retry-after"));
        weightTracker.blockFor(Number.isFinite(retryAfter) ? retryAfter : null, Date.now());
        return Response.json({ error: "rate limited by Binance" }, { status: 429 });
      }
      if (!upstream.ok) return Response.json({ error: "Binance rejected the request" }, { status: 502 });
      cache = { at: now, symbols: parseExchangeInfo(await upstream.json()) };
    } catch {
      return Response.json({ error: "Binance is unreachable or sent an unexpected format" }, { status: 502 });
    }
  }

  const symbols = wanted ? cache.symbols.filter((s) => s.symbol === wanted) : cache.symbols;
  return Response.json({ symbols });
}
