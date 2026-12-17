import type { SocketLike } from "@/lib/chart/candle-feed";
import { clampSpeed } from "./player";

/** Stream name of a Binance WebSocket URL: `.../ws/<stream>` or `.../stream?streams=<stream>`. */
function streamOf(url: string): string {
  const parsed = new URL(url);
  const combined = parsed.searchParams.get("streams");
  return combined ?? decodeURIComponent(parsed.pathname.split("/").pop() ?? "");
}

export function fixtureStreamUrl(wsUrl: string, speed: number): string {
  const query = new URLSearchParams({ stream: streamOf(wsUrl), speed: String(speed) });
  return `/api/fixtures/stream?${query}`;
}

/** Replay speed for this page: `?fixtures_speed=N` in the page URL, else `NEXT_PUBLIC_FIXTURES_SPEED`, else ×1. */
export function pageReplaySpeed(): number {
  const fromUrl = new URLSearchParams(window.location.search).get("fixtures_speed");
  return clampSpeed(Number(fromUrl ?? process.env.NEXT_PUBLIC_FIXTURES_SPEED ?? 1));
}

/**
 * Stands in for a browser WebSocket when `FIXTURES=1`: the messages come from the server's
 * replay of the recording (`/api/fixtures/stream`) instead of from Binance.
 */
export class FixtureSocket implements SocketLike {
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  private readonly source: EventSource;

  constructor(wsUrl: string, opts: { speed?: number; EventSource?: typeof EventSource } = {}) {
    const Source = opts.EventSource ?? EventSource;
    this.source = new Source(fixtureStreamUrl(wsUrl, opts.speed ?? pageReplaySpeed()));
    this.source.onmessage = (ev) => this.onmessage?.(ev);
    this.source.onerror = (ev) => {
      // EventSource would silently reconnect and restart the replay: surface the failure instead
      this.source.close();
      this.onerror?.(ev);
    };
  }

  close(): void {
    this.source.close();
  }
}
