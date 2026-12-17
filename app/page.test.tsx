// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { defaultSettings } from "@/lib/settings/schema";
import type { Settings } from "@/lib/types";

// lightweight-charts needs a real canvas; the layout is what this test is about
const chartProps = vi.fn();
vi.mock("@/components/chart/candle-chart", () => ({
  CandleChart: (props: { symbol: string; tf: string }) => {
    chartProps(props);
    return <div data-testid="candle-chart" />;
  },
}));

import Home from "./page";

// A tiny stand-in for the server: /api/settings keeps what was PUT, everything else is unreachable
let stored: Settings;
const puts: Partial<Settings>[] = [];
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  if (url === "/api/settings") {
    if (init?.method === "PUT") {
      const patch = JSON.parse(String(init.body)) as Partial<Settings>;
      puts.push(patch);
      stored = { ...stored, ...patch };
    }
    return new Response(JSON.stringify(stored));
  }
  if (url.startsWith("/api/symbols")) {
    const symbol = new URL(url, "http://x").searchParams.get("symbol");
    const known = symbol === "ETHUSDT" || symbol === "BTCUSDT";
    return new Response(JSON.stringify({ symbols: known ? [{ symbol, tickSize: "0.1", pricePrecision: 1 }] : [] }));
  }
  return new Response("{}", { status: 503 });
});

beforeEach(() => {
  stored = defaultSettings();
  puts.length = 0;
  chartProps.mockClear();
  localStorage.clear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test("home page shows the Scalp Terminal title", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "Scalp Terminal" })).toBeDefined();
});

test("layout has the top bar, the main chart and the right column", () => {
  render(<Home />);
  expect(screen.getByTestId("top-bar")).toBeDefined();
  expect(screen.getByTestId("main-chart")).toBeDefined();
  expect(screen.getByTestId("right-column")).toBeDefined();
});

test("the chart opens on the last symbol and timeframe saved on the server, not on the defaults first", async () => {
  stored = { ...defaultSettings(), lastSymbol: "ETHUSDT", defaultTf: "15m" };
  render(<Home />);
  await screen.findByTestId("candle-chart");
  expect(screen.getByTestId("symbol").textContent).toBe("ETHUSDT");
  expect(screen.getByTestId("tf-15m").getAttribute("aria-pressed")).toBe("true");
  // the chart never mounted for the default BTCUSDT / 5m while the settings were loading
  expect(chartProps.mock.calls.every(([p]) => p.symbol === "ETHUSDT" && p.tf === "15m")).toBe(true);
});

test("switching the timeframe saves it as the last timeframe", async () => {
  render(<Home />);
  await screen.findByTestId("candle-chart");
  fireEvent.click(screen.getByTestId("tf-1h"));
  await waitFor(() => expect(puts).toContainEqual({ defaultTf: "1h" }));
});

test("entering a symbol of the universe switches to it and saves it; an unknown one is refused", async () => {
  render(<Home />);
  await screen.findByTestId("candle-chart");
  const input = screen.getByTestId("symbol-input");

  fireEvent.change(input, { target: { value: "nopeusdt" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(screen.getByTestId("symbol-error")).toBeDefined());
  expect(screen.getByTestId("symbol").textContent).toBe("BTCUSDT");
  expect(puts).toEqual([]);

  fireEvent.change(input, { target: { value: "ethusdt" } });
  await act(async () => { fireEvent.submit(input.closest("form")!); });
  await waitFor(() => expect(screen.getByTestId("symbol").textContent).toBe("ETHUSDT"));
  expect(puts).toContainEqual({ lastSymbol: "ETHUSDT" });
});

test("the gear opens the settings panel, Esc closes it, and an edit is saved on the server", async () => {
  render(<Home />);
  await screen.findByTestId("candle-chart");
  expect(screen.queryByTestId("settings-panel")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  const risk = screen.getByLabelText("Риск на сделку, USDT");
  fireEvent.change(risk, { target: { value: "42" } });
  fireEvent.blur(risk);
  await waitFor(() => expect(puts).toContainEqual({ riskUsdt: 42 }));

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByTestId("settings-panel")).toBeNull();
});

test("the panel that was open when the page was left opens again; closing it forgets it", async () => {
  localStorage.setItem("scalp.view.lastPanel", "settings");
  render(<Home />);
  await screen.findByTestId("settings-panel");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(localStorage.getItem("scalp.view.lastPanel")).toBeNull();
});
