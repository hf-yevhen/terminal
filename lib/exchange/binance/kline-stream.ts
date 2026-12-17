import { z } from "zod";
import type { Candle, TF } from "@/lib/types";

const decimal = z.string().transform(Number).pipe(z.number().finite());

/** `<symbol>@kline_<tf>` event (PRD §2). Unknown fields are ignored. */
const klineEvent = z.object({
  e: z.literal("kline"),
  E: z.number(),
  s: z.string(),
  k: z.object({
    t: z.number().int(), i: z.string(), x: z.boolean(), n: z.number().int(),
    o: decimal, h: decimal, l: decimal, c: decimal, v: decimal, q: decimal, Q: decimal,
  }),
});

export interface KlineUpdate { symbol: string; tf: string; candle: Candle; eventTime: number; }

/** Normalises one kline event; returns null for any other message (pong, subscribe ack, errors). */
export function parseKlineEvent(raw: unknown): KlineUpdate | null {
  // Combined streams wrap the payload in { stream, data }
  const payload =
    typeof raw === "object" && raw !== null && "data" in raw ? (raw as { data: unknown }).data : raw;
  const parsed = klineEvent.safeParse(payload);
  if (!parsed.success) return null;
  const { s, E, k } = parsed.data;
  return {
    symbol: s, tf: k.i, eventTime: E,
    candle: { t: k.t, o: k.o, h: k.h, l: k.l, c: k.c, v: k.v, qv: k.q, takerBuyQv: k.Q,
      trades: k.n, closed: k.x },
  };
}

/** Browser WebSocket URL of one kline stream on the `/market` route (PRD §2). */
export function klineStreamUrl(wsBase: string, symbol: string, tf: TF): string {
  return `${wsBase.replace(/\/$/, "")}/market/ws/${symbol.toLowerCase()}@kline_${tf}`;
}
