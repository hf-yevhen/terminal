import { fixtureRest, fixturesEnabled } from "@/lib/fixtures/server";
import { BINANCE_REST } from "./endpoints";
import { klinesWeight } from "./klines";
import { weightTracker } from "./weight";

/** `fetchedAt` is the "now" of the answer: the receive time, or the recording's time in FIXTURES mode. */
export type BinanceResult = { ok: true; response: Response; fetchedAt: number } | { ok: false; error: Response };

const rateLimited = (status: 429 | 418, retryAfterSec: number): Response =>
  Response.json(
    { error: status === 418 ? "IP banned by Binance" : "rate limited by Binance" },
    { status, headers: { "Retry-After": String(retryAfterSec) } },
  );

/**
 * One GET to Binance REST for our route handlers (PRD §2): honours the back-off window, tracks
 * the used weight, and turns 429/418 (kept apart: 418 is an IP ban), network and other upstream
 * failures into ready-made error responses.
 */
export async function fetchBinance(path: string, params: Record<string, string>): Promise<BinanceResult> {
  if (fixturesEnabled()) return fetchFromFixtures(path, params);
  if (weightTracker.isBlocked(Date.now())) {
    return { ok: false, error: rateLimited(429, weightTracker.retryAfterSec(Date.now())) };
  }

  const url = new URL(path, BINANCE_REST);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  let upstream: Response;
  try {
    upstream = await fetch(url, { cache: "no-store" });
  } catch {
    return { ok: false, error: Response.json({ error: "Binance is unreachable" }, { status: 502 }) };
  }
  weightTracker.record(upstream.headers);

  if (upstream.status === 429 || upstream.status === 418) {
    const retryAfter = Number(upstream.headers.get("retry-after"));
    const now = Date.now();
    weightTracker.blockFor(Number.isFinite(retryAfter) ? retryAfter : null, now);
    return { ok: false, error: rateLimited(upstream.status, weightTracker.retryAfterSec(now)) };
  }
  if (!upstream.ok) {
    return {
      ok: false,
      error: Response.json({ error: "Binance rejected the request", status: upstream.status }, { status: 502 }),
    };
  }
  return { ok: true, response: upstream, fetchedAt: Date.now() };
}

/** FIXTURES=1: the request is answered from the recording; the network is never touched. */
function fetchFromFixtures(path: string, params: Record<string, string>): BinanceResult {
  const hit = fixtureRest(path, params);
  if (!hit) {
    return {
      ok: false,
      error: Response.json({ error: "request not found in the fixture recording", path, params }, { status: 502 }),
    };
  }
  if (hit.status !== 200) return { ok: false, error: Response.json(hit.body, { status: hit.status }) };
  return { ok: true, response: Response.json(hit.body), fetchedAt: hit.at };
}

/** Weight headers for a klines response: what this request costs and what Binance last reported used. */
export function klinesWeightHeaders(limit: number): Record<string, string> {
  return {
    "X-Request-Weight": String(klinesWeight(limit)),
    "X-Used-Weight-1m": String(weightTracker.usedWeight1m),
  };
}
