import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseRecording } from "../lib/fixtures/recording";

// No mocks in this file: the dev server runs with FIXTURES=1 (see playwright.config.ts), so /api/*
// and the kline stream are answered by the recording in fixtures/recording.jsonl.
const recording = parseRecording(readFileSync("fixtures/recording.jsonl", "utf8"));
const streamCloses = new Set(
  recording.ws.filter((e) => e.stream === "btcusdt@kline_5m")
    // the header prints the number, not Binance's fixed-decimals text ("45300.50" -> "45300.5")
    .map((e) => String(Number((e.data as { k: { c: string } }).k.c))),
);

test("the chart shows the recorded history and follows the replayed live stream", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("connection")).toHaveText(/Связь есть/);
  await expect(page.getByTestId("candle-chart").locator("canvas").first()).toBeVisible();
  await expect(page.getByTestId("clock-warning")).toHaveCount(0);

  // the header price starts from the recorded history and then moves with the replayed stream
  const price = page.getByTestId("last-price");
  await expect(price).toHaveText(/^\d+(\.\d+)?$/);
  const initial = await price.innerText();
  await expect.poll(async () => price.innerText(), { timeout: 20_000 }).not.toBe(initial);
  expect(streamCloses.has(await price.innerText())).toBe(true);
});

// FIXTURES=1 must keep the browser off the network: nothing but our own origin is contacted
test("the app runs from fixtures without any external request", async ({ page, baseURL }) => {
  const external: string[] = [];
  const isOwn = (url: string) => new URL(url).host === new URL(baseURL!).host; // http and ws alike
  page.on("request", (request) => {
    if (!isOwn(request.url())) external.push(request.url());
  });
  page.on("websocket", (ws) => {
    if (!isOwn(ws.url())) external.push(ws.url());
  });
  await page.route((url) => !isOwn(url.href), (route) => route.abort());

  await page.goto("/");
  await expect(page.getByTestId("connection")).toHaveText(/Связь есть/);
  await expect(page.getByTestId("last-price")).toHaveText(/^\d+(\.\d+)?$/);

  expect(external).toEqual([]);
});

test("the replay endpoint answers only for streams in the recording", async ({ request }) => {
  const missing = await request.get("/api/fixtures/stream?stream=nosuch@kline_5m");
  expect(missing.status()).toBe(404);
  const noStream = await request.get("/api/fixtures/stream");
  expect(noStream.status()).toBe(400);
});
