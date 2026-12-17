import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseRecording } from "../lib/fixtures/recording";

// No mocks here: the dev server runs with FIXTURES=1 (see playwright.config.ts), so /api/* and
// the kline stream are answered by the recording in fixtures/recording.jsonl.
const recording = parseRecording(readFileSync("fixtures/recording.jsonl", "utf8"));
const streamCloses = new Set(
  recording.ws.filter((e) => e.stream === "btcusdt@kline_5m")
    // the header prints the number, not Binance's fixed-decimals text ("45300.50" -> "45300.5")
    .map((e) => String(Number((e.data as { k: { c: string } }).k.c))),
);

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

test("the chart renders history and follows the replayed live stream", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("connection")).toHaveText(/Связь есть/);
  await expect(page.getByTestId("candle-chart").locator("canvas").first()).toBeVisible();
  // lightweight-charts keeps its attribution logo
  await expect(page.getByTestId("candle-chart").locator('a[href*="tradingview.com"]')).toHaveCount(1);

  // the header price starts from the recorded history and then moves with the replayed stream
  const price = page.getByTestId("last-price");
  await expect(price).toHaveText(/^\d+(\.\d+)?$/);
  const initial = await price.innerText();
  await expect.poll(async () => price.innerText(), { timeout: 20_000 }).not.toBe(initial);
  expect(streamCloses.has(await price.innerText())).toBe(true);
});
