import { expect, test } from "vitest";
import { defaultLogicalRange, HISTORY_BARS } from "./viewport";

test("shows the last 150 of 1000 candles with a 12-bar right offset", () => {
  expect(defaultLogicalRange(1000)).toEqual({ from: 850, to: 1011 });
});

test("short histories start at the first bar", () => {
  expect(defaultLogicalRange(30)).toEqual({ from: 0, to: 41 });
});

test("history size comes from the defaults config", () => {
  expect(HISTORY_BARS).toBe(1000);
});
