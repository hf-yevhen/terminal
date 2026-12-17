import { expect, test } from "@playwright/test";
import rest from "../fixtures/binance/klines-BTCUSDT-5m.json";
import stream from "../fixtures/binance/kline-stream-BTCUSDT-5m.json";
import { parseKlineRows } from "../lib/exchange/binance/klines";

// The page talks to our own /api and to the Binance /market stream. Both are replaced with
// recorded fixtures so the layout test never depends on the network.
test.beforeEach(async ({ page }) => {
  const candles = parseKlineRows(rest.rows, rest.fetchedAt);
  await page.route("**/api/klines*", (route) => route.fulfill({ json: { candles } }));
  await page.route("**/api/symbols*", (route) =>
    route.fulfill({ json: { symbols: [{ symbol: "BTCUSDT", tickSize: "0.10", pricePrecision: 2 }] } }),
  );
  await page.routeWebSocket(/fstream\.binance\.com\/market\/ws\/btcusdt@kline_5m/, (ws) => {
    for (const event of stream.events) ws.send(JSON.stringify(event));
  });
});

test("layout zones from PRD §4 are present", async ({ page }) => {
  await page.goto("/");

  const top = page.getByTestId("top-bar");
  await expect(top).toBeVisible();
  expect((await top.boundingBox())?.height).toBe(48);

  await expect(page.getByTestId("main-chart")).toBeVisible();

  const right = page.getByTestId("right-column");
  await expect(right).toBeVisible();
  expect((await right.boundingBox())?.width).toBe(320);

  // one page without scrolling
  const scroll = await page.evaluate(() => ({
    h: document.documentElement.scrollHeight, ih: window.innerHeight,
  }));
  expect(scroll.h).toBeLessThanOrEqual(scroll.ih);
});

test("the chart renders history and the live last candle", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("connection")).toHaveText(/Связь есть/);
  await expect(page.getByTestId("candle-chart").locator("canvas").first()).toBeVisible();
  // the last close of the fixture stream is the header price
  const lastClose = Number(stream.events.at(-1)?.k.c);
  await expect(page.getByTestId("last-price")).toHaveText(String(lastClose));
  // lightweight-charts keeps its attribution logo
  await expect(page.getByTestId("candle-chart").locator('a[href*="tradingview.com"]')).toHaveCount(1);
});
