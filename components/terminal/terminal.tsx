"use client";

import { useState } from "react";
import { CandleChart } from "@/components/chart/candle-chart";
import { TopBar } from "@/components/terminal/top-bar";
import { DEFAULTS } from "@/config/defaults";
import type { FeedStatus } from "@/lib/chart/candle-feed";
import type { Candle } from "@/lib/types";

// Tracer: one fixed symbol on the default timeframe; the switchers and the asset list come later
const SYMBOL = "BTCUSDT";

// Layout shell of PRD §4: top bar 48 px, main chart area, right column 320 px
export function Terminal() {
  const [status, setStatus] = useState<FeedStatus>("connecting");
  const [lastCandle, setLastCandle] = useState<Candle | null>(null);
  const tf = DEFAULTS.chart.defaultTf;

  return (
    <div className="flex h-screen min-h-0 w-full flex-col overflow-hidden">
      <TopBar symbol={SYMBOL} tf={tf} lastPrice={lastCandle?.c ?? null} status={status} />
      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1" data-testid="main-chart" aria-label="График">
          <CandleChart symbol={SYMBOL} tf={tf} onStatus={setStatus} onLastCandle={setLastCandle} />
        </main>
        <aside
          className="w-80 shrink-0 border-l border-border p-3 text-sm text-muted-foreground"
          data-testid="right-column"
          aria-label="Активы"
        >
          Список активов появится позже
        </aside>
      </div>
    </div>
  );
}
