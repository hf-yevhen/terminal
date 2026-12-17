import type { Candle } from "@/lib/types";

/**
 * Buffer-then-merge by openTime (PRD §5, «Загрузка и обновление», step 3).
 * WebSocket data overwrites REST for the same candle, so a candle that closed while the
 * history request was in flight is not lost. One exception: a closed REST candle is never
 * replaced by an unclosed event (it can only be an older snapshot of the same candle).
 */
export function mergeHistoryWithBuffer(history: Candle[], buffered: Candle[]): Candle[] {
  const firstT = history.length > 0 ? history[0].t : -Infinity;
  const byT = new Map<number, Candle>();
  for (const c of history) byT.set(c.t, c);
  for (const live of buffered) {
    if (live.t < firstT) continue;
    const known = byT.get(live.t);
    if (known?.closed && !live.closed) continue;
    byT.set(live.t, live);
  }
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

/** Applies one live candle to an ascending series: replace by openTime, or append. */
export function upsertCandle(series: Candle[], candle: Candle): Candle[] {
  const last = series[series.length - 1];
  if (!last || candle.t > last.t) return [...series, candle];
  const i = series.findIndex((c) => c.t === candle.t);
  if (i === -1) return series;
  const next = series.slice();
  next[i] = candle;
  return next;
}
