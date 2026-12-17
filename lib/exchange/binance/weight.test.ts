import { expect, test } from "vitest";
import { klinesWeight, klinesQuery } from "./klines";
import { WeightTracker } from "./weight";

test.each([[1, 1], [99, 1], [100, 2], [499, 2], [500, 5], [1000, 5], [1001, 10], [1500, 10]])(
  "klines limit %i weighs %i",
  (limit, weight) => expect(klinesWeight(limit)).toBe(weight),
);

test("records the used weight from the Binance header", () => {
  const t = new WeightTracker();
  t.record(new Headers({ "X-MBX-USED-WEIGHT-1M": "17" }), 1000);
  expect(t.usedWeight1m).toBe(17);
  expect(t.observedAt).toBe(1000);
  t.record(new Headers(), 2000);
  expect(t.usedWeight1m).toBe(17);
});

test("blocks requests for Retry-After after a 429/418, defaulting to 60 s", () => {
  const t = new WeightTracker();
  expect(t.isBlocked(0)).toBe(false);
  t.blockFor(null, 10_000);
  expect(t.isBlocked(69_999)).toBe(true);
  expect(t.isBlocked(70_000)).toBe(false);
  t.blockFor(120, 10_000);
  expect(t.retryAfterSec(10_000)).toBe(120);
});

test("klines query: defaults, coercion and bounds", () => {
  expect(klinesQuery.parse({ symbol: "BTCUSDT", tf: "5m" })).toEqual({ symbol: "BTCUSDT", tf: "5m", limit: 1000 });
  expect(klinesQuery.parse({ symbol: "BTCUSDT", tf: "1h", limit: "500", endTime: "1700000000000" }))
    .toMatchObject({ limit: 500, endTime: 1_700_000_000_000 });
  expect(klinesQuery.safeParse({ symbol: "btc/usdt", tf: "5m" }).success).toBe(false);
  expect(klinesQuery.safeParse({ symbol: "BTCUSDT", tf: "3m" }).success).toBe(false);
  expect(klinesQuery.safeParse({ symbol: "BTCUSDT", tf: "5m", limit: "1501" }).success).toBe(false);
});
