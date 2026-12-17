import { expect, test } from "@playwright/test";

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
