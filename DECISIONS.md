# Decisions

Log of small implementation decisions (PRD §0). One line each; ADRs in `docs/adr/` are for hard-to-reverse choices.

- 2026-12-17 · T01 · Defaults config: App. B keys keep their App. B names; composite rows are split into sub-keys, and keys added for numbers that live only in the PRD text carry their unit (`Pct` = percent so 5 means 5%, `Bps`, `Usdt`, `Sec`/`Ms`/`Min`/`H`, `Atr` = ATR multiple, `Bars`, `Frac` = fraction).
- 2026-12-17 · T01 · `rating.penalties` are stored as positive SR points that the rating subtracts (App. B writes them as −15, −10, …).
- 2026-12-17 · T01 · `reversal.weights` in App. B sum to 95, not 100; kept as written, because §10.7 says they are always normalised to 100 at runtime.
- 2026-12-17 · T01 · Vitest runs in the `node` environment by default (most tests are pure math); component tests opt in with a `// @vitest-environment jsdom` docblock.
- 2026-12-17 · T01 · Playwright drives the installed Google Chrome (`channel: "chrome"`) because the bundled Chromium does not support macOS 13; `PW_BUNDLED_CHROMIUM=1` switches back (CI, Docker).
- 2026-12-17 · T01 · shadcn/ui initialised with its current default preset (`base-nova`, Base UI primitives, `cn` package instead of clsx + tailwind-merge); dark theme forced via the `dark` class on `<html>`.
- 2026-12-17 · T01 · `turbopack.root` pinned to the project folder so a lockfile in a parent folder is never picked up.
- 2026-12-17 · T01 · Single-value App. B rows whose value is a formula become an object of its numbers under the App. B name: `funding.normalize` = `{ toH, defaultIntervalH }`.
- 2026-12-17 · T01 · `backtest.feeBps` is derived from `fee` (taker/taker = 5 + 5, maker entry = 2 + 5), so one fee schedule drives both live costs and backtests.
- 2026-12-17 · T01 · `liq.cascade` and `tape` share the `TurnoverThreshold` shape (`minUsdt`, `turnoverMult`, `turnoverAvgMin`); the formula is documented once, on the type.
- 2026-12-17 · T01 · App. B "около 2000 веса за 3 мин" is stored as its knob from §10.3, `warmup.maxWeightFrac` = 0.5 of the Binance weight limit; the 2000 / 3 min are its outcome.
- 2026-12-17 · T01 · `test:watch` script added beyond App. C as a local dev convenience; CI uses `test`.
- 2026-12-17 · T01 · `package.json` keeps only `trustedDependencies`; the `ignoreScripts` list from the initial commit is not a bun field and contradicted it.
- 2026-12-17 · T01 · App. C's "standalone" build is deferred to ticket 48 (T30, Docker): Next.js 16 warns that `next start` does not work with `output: "standalone"`, and App. C runs `bun run start` as `next start`; ticket 48 switches the image to `node .next/standalone/server.js`.
- 2026-12-17 · T02 · Browser kline stream URL is `<BINANCE_WS>/market/ws/<symbol>@kline_<tf>` (verified live: the raw-stream form on the `/market` route delivers data). The browser reads the base from `NEXT_PUBLIC_BINANCE_WS` because `BINANCE_WS` is server-only in Next.js; both default to `wss://fstream.binance.com`.
- 2026-12-17 · T02 · `Candle.closed` for REST rows is `closeTime <= now` (the forming candle's closeTime is in the future); for stream events it is the `x` flag.
- 2026-12-17 · T02 · The history/stream merge lets WebSocket overwrite REST for the same openTime, except that a closed REST candle is never replaced by an unclosed event, and buffered events older than the first history candle are dropped (they would create a gap).
- 2026-12-17 · T02 · `Candle.closed` of REST rows uses the server clock; near a candle boundary a fast clock can mark the forming candle closed, which only suppresses buffered unclosed events for it — the stream's own closing event (`x`) still wins. Exchange-time offset (`/fapi/v1/time`) arrives with ticket 04.
- 2026-12-17 · T02 · `CandleFeed` keeps the first failure (`error` before `close`, or a socket dying mid-load) and never reports «live» after it; the loaded history is still shown. Reconnecting is ticket 04.
- 2026-12-17 · T02 · All Binance REST calls from route handlers go through `fetchBinance` (back-off window, used-weight tracking, 429 vs 418 kept apart, `Retry-After` always set). Route weights are exposed as `X-Request-Weight` / `X-Used-Weight-1m` response headers.
- 2026-12-17 · T02 · New defaults keys beyond App. B: `chart.visibleBars` (150), `chart.rightOffsetBars` (12), `rest.exchangeInfoCacheMin` (60), `rest.defaultBackoffSec` (60); the numbers come from PRD §3/§5 text.
- 2026-12-17 · T02 · `/api/symbols` ships in tracer form (universe + `tickSize` + `pricePrecision`, cached 1 h, `?symbol=` filter); 24h tickers are added by ticket 07. `tickSize` stays a decimal string so precision is read from its text (`0.1.toFixed(20)` is not `0.1`).
- 2026-12-17 · T02 · `/api/klines` has no response cache yet and its weight tracking is basic (last `X-MBX-USED-WEIGHT-1M` plus a back-off window after 429/418); the shared rate limiter belongs to ticket 04.
- 2026-12-17 · T02 · Fixtures under `fixtures/binance/` were recorded once by a throwaway script (REST klines + the kline stream across a real 5m close, and a trimmed exchangeInfo); the repeatable `fixtures:record` is ticket 03. e2e replaces `/api/*` and the Binance WebSocket with these fixtures (`page.routeWebSocket`), so it never needs the network.
- 2026-12-17 · T02 · Not in this ticket, by its scope: the price-line countdown, the last price from `@aggTrade`, the timeframe switcher and left-scroll history paging; the header price comes from the last kline close until then.
