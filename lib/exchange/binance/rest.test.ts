import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchBinance } from "./rest";
import { weightTracker } from "./weight";

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  weightTracker.blockedUntil = 0;
  weightTracker.usedWeight1m = 0;
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

test("passes a good response through and records the used weight", async () => {
  fetchMock.mockResolvedValue(new Response("[]", { headers: { "x-mbx-used-weight-1m": "12" } }));
  const result = await fetchBinance("/fapi/v1/klines", { symbol: "BTCUSDT" });
  expect(result.ok).toBe(true);
  expect(weightTracker.usedWeight1m).toBe(12);
  expect(String(fetchMock.mock.calls[0][0])).toContain("/fapi/v1/klines?symbol=BTCUSDT");
});

test("429 blocks further requests and carries Retry-After", async () => {
  fetchMock.mockResolvedValue(new Response("", { status: 429, headers: { "retry-after": "30" } }));
  const first = await fetchBinance("/x", {});
  expect(first.ok).toBe(false);
  if (first.ok) return;
  expect(first.error.status).toBe(429);
  expect(first.error.headers.get("Retry-After")).toBe("30");

  const second = await fetchBinance("/x", {});
  expect(fetchMock).toHaveBeenCalledTimes(1); // short-circuited, nothing sent to Binance
  expect(second.ok === false && second.error.status).toBe(429);
});

test("418 stays a 418 (IP ban) and falls back to the default back-off", async () => {
  fetchMock.mockResolvedValue(new Response("", { status: 418 }));
  const result = await fetchBinance("/x", {});
  if (result.ok) throw new Error("expected an error");
  expect(result.error.status).toBe(418);
  expect(result.error.headers.get("Retry-After")).toBe("60");
});

test("network failure and upstream 5xx become 502", async () => {
  fetchMock.mockRejectedValueOnce(new Error("down"));
  const down = await fetchBinance("/x", {});
  expect(down.ok === false && down.error.status).toBe(502);
  fetchMock.mockResolvedValueOnce(new Response("", { status: 503 }));
  const bad = await fetchBinance("/x", {});
  expect(bad.ok === false && bad.error.status).toBe(502);
});
