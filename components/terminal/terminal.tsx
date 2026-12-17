"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CandleChart } from "@/components/chart/candle-chart";
import { StaleFrame } from "@/components/chart/stale-frame";
import { AssetList } from "@/components/terminal/asset-list";
import { RestBanner } from "@/components/terminal/rest-banner";
import { TopBar } from "@/components/terminal/top-bar";
import { DEFAULTS } from "@/config/defaults";
import type { FeedStatus } from "@/lib/chart/candle-feed";
import { isStale } from "@/lib/chart/stale";
import { useBrowserClock, useHealth } from "@/lib/health/use-health";
import type { Candle } from "@/lib/types";

// Tracer: the symbol comes from the asset list, the timeframe stays fixed until its switcher arrives
const DEFAULT_SYMBOL = "BTCUSDT";

// Layout shell of PRD §4: top bar 48 px, main chart area, right column 320 px
export function Terminal() {
  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [status, setStatus] = useState<FeedStatus>("connecting");
  const [lastCandle, setLastCandle] = useState<Candle | null>(null);
  const tf = DEFAULTS.chart.defaultTf;
  // The header shows the last candle's price: forget the old symbol's while the new one loads
  const openSymbol = (next: string) => {
    if (next === symbol) return;
    setSymbol(next);
    setLastCandle(null);
  };
  const health = useHealth();
  const browserClock = useBrowserClock();

  // Arrival time of the last kline event; a ref, so the ~4 events a second do not re-render the page
  const lastDataAt = useRef(0);
  const [stale, setStale] = useState(false);
  const markData = useCallback((at: number) => { lastDataAt.current = at; }, []);
  useEffect(() => {
    lastDataAt.current = Date.now(); // no data yet counts from the page load
    const timer = setInterval(() => setStale(isStale(Date.now(), lastDataAt.current)), 500);
    return () => clearInterval(timer);
  }, []);

  const clockOffset = browserClock?.warning ? browserClock.offsetMs : health?.clock.warning ? health.clock.offsetMs : null;

  return (
    <div className="flex h-screen min-h-0 w-full flex-col overflow-hidden">
      <TopBar symbol={symbol} tf={tf} lastPrice={lastCandle?.c ?? null} status={status} clockWarningMs={clockOffset} />
      {health && <RestBanner status={health.rest.status} retryAfterSec={health.rest.retryAfterSec} />}
      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1" data-testid="main-chart" aria-label="График">
          <CandleChart symbol={symbol} tf={tf} onStatus={setStatus} onLastCandle={setLastCandle} onData={markData} />
          <StaleFrame stale={stale} />
        </main>
        <aside
          className="w-80 shrink-0 border-l border-border"
          data-testid="right-column"
          aria-label="Активы"
        >
          <AssetList activeSymbol={symbol} onSelect={openSymbol} />
        </aside>
      </div>
    </div>
  );
}
