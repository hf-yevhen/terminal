import { DEFAULTS } from "@/config/defaults";

/** Default zoom (PRD §5): the last ~150 candles plus a right offset of ≈12 bars for the book strip and Fibo labels. */
export const VISIBLE_BARS = 150;
export const RIGHT_OFFSET_BARS = 12;

export function defaultLogicalRange(barCount: number): { from: number; to: number } {
  return { from: Math.max(0, barCount - VISIBLE_BARS), to: barCount - 1 + RIGHT_OFFSET_BARS };
}

export const HISTORY_BARS = DEFAULTS.chart.historyBars;
