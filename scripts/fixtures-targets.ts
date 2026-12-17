import { DEFAULTS } from "@/config/defaults";
import type { Target } from "@/lib/fixtures/record-session";

const SYMBOL = "BTCUSDT";
const TIMEFRAMES = ["1m", "5m", "15m", "1h"] as const;

/**
 * What `bun run fixtures:record` captures. Later tickets that add a stream or a REST call
 * extend this list (and the recording is re-recorded), so their e2e tests run from fixtures too.
 *
 * Streams: the 5m kline plus what the header reads (T05): trades, mark price + funding, 24h ticker.
 * The other timeframes have their history here but no live stream: four kline streams would
 * quadruple the file, and a stream that is not recorded just stays silent in FIXTURES mode.
 */
export const TARGET: Target = {
  rest: [
    { path: "/fapi/v1/exchangeInfo", params: {} },
    { path: "/fapi/v1/fundingInfo", params: {} },
    ...TIMEFRAMES.map((interval) => ({
      path: "/fapi/v1/klines",
      params: { symbol: SYMBOL, interval, limit: String(DEFAULTS.chart.historyBars) },
    })),
  ],
  streams: [
    { route: "market", name: "btcusdt@kline_5m" },
    { route: "market", name: "btcusdt@aggTrade" },
    { route: "market", name: "btcusdt@markPrice@1s" },
    { route: "market", name: "btcusdt@ticker" },
  ],
};
