import { DEFAULTS } from "@/config/defaults";
import type { Target } from "@/lib/fixtures/record-session";

/**
 * What `bun run fixtures:record` captures. Later tickets that add a stream or a REST call
 * extend this list (and the recording is re-recorded), so their e2e tests run from fixtures too.
 */
export const TARGET: Target = {
  rest: [
    { path: "/fapi/v1/exchangeInfo", params: {} },
    {
      path: "/fapi/v1/klines",
      params: { symbol: "BTCUSDT", interval: "5m", limit: String(DEFAULTS.chart.historyBars) },
    },
  ],
  streams: [{ route: "market", name: "btcusdt@kline_5m" }],
};
