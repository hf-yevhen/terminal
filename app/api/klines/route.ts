import { BINANCE_REST } from "@/lib/exchange/binance/endpoints";
import { klinesQuery, parseKlineRows } from "@/lib/exchange/binance/klines";
import { weightTracker } from "@/lib/exchange/binance/weight";

// Proxy of GET /fapi/v1/klines with validation on both sides (PRD §2, §3)
export async function GET(request: Request) {
  const query = klinesQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) {
    return Response.json({ error: "invalid query", issues: query.error.issues }, { status: 400 });
  }
  const { symbol, tf, limit, endTime } = query.data;

  const now = Date.now();
  if (weightTracker.isBlocked(now)) {
    return Response.json({ error: "rate limited by Binance" }, {
      status: 429, headers: { "Retry-After": String(weightTracker.retryAfterSec(now)) },
    });
  }

  const url = new URL("/fapi/v1/klines", BINANCE_REST);
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("interval", tf);
  url.searchParams.set("limit", String(limit));
  if (endTime !== undefined) url.searchParams.set("endTime", String(endTime));

  let upstream: Response;
  try {
    upstream = await fetch(url, { cache: "no-store" });
  } catch {
    return Response.json({ error: "Binance is unreachable" }, { status: 502 });
  }
  weightTracker.record(upstream.headers, Date.now());

  if (upstream.status === 429 || upstream.status === 418) {
    const retryAfter = Number(upstream.headers.get("retry-after"));
    weightTracker.blockFor(Number.isFinite(retryAfter) ? retryAfter : null, Date.now());
    return Response.json({ error: "rate limited by Binance" }, {
      status: 429, headers: { "Retry-After": String(weightTracker.retryAfterSec(Date.now())) },
    });
  }
  if (!upstream.ok) {
    return Response.json({ error: "Binance rejected the request", status: upstream.status }, { status: 502 });
  }

  try {
    const candles = parseKlineRows(await upstream.json(), Date.now());
    return Response.json({ candles }, { headers: { "X-Used-Weight-1m": String(weightTracker.usedWeight1m) } });
  } catch {
    return Response.json({ error: "unexpected klines format from Binance" }, { status: 502 });
  }
}
