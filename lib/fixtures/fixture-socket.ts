import type { WsSocket } from "@/lib/ws/ws-manager";
import { resolveSpeed } from "./player";

export function fixtureStreamUrl(stream: string, speed: number): string {
  return `/api/fixtures/stream?${new URLSearchParams({ stream, speed: String(speed) })}`;
}

/** Replay speed for this page: `?fixtures_speed=N` in the page URL, else `NEXT_PUBLIC_FIXTURES_SPEED`, else ×1. */
export function pageReplaySpeed(): number {
  const fromUrl = new URLSearchParams(window.location.search).get("fixtures_speed");
  return resolveSpeed(fromUrl, process.env.NEXT_PUBLIC_FIXTURES_SPEED);
}

interface Command { method: string; params?: string[]; id: number }

/**
 * Stands in for the browser WebSocket when `FIXTURES=1`. It speaks the slice of the Binance
 * protocol `WsManager` uses (SUBSCRIBE, UNSUBSCRIBE, LIST_SUBSCRIPTIONS, each answered with
 * `{ result, id }`) and feeds every subscribed stream from the server's replay of the recording
 * (`/api/fixtures/stream`) instead of from Binance.
 */
export class FixtureSocket implements WsSocket {
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  private readonly sources = new Map<string, EventSource>();
  private readonly speed: number;
  private readonly Source: typeof EventSource;
  private closed = false;

  constructor(opts: { speed?: number; EventSource?: typeof EventSource } = {}) {
    this.speed = opts.speed ?? pageReplaySpeed();
    this.Source = opts.EventSource ?? EventSource;
    // A real socket opens asynchronously: the manager assigns its handlers right after creating it
    setTimeout(() => !this.closed && this.onopen?.(new Event("open")), 0);
  }

  send(data: string): void {
    const command = JSON.parse(data) as Command;
    switch (command.method) {
      case "SUBSCRIBE":
        for (const stream of command.params ?? []) this.startStream(stream);
        return this.reply(command.id, null);
      case "UNSUBSCRIBE":
        for (const stream of command.params ?? []) this.stopStream(stream);
        return this.reply(command.id, null);
      case "LIST_SUBSCRIPTIONS":
        return this.reply(command.id, [...this.sources.keys()]);
      default:
        return this.reply(command.id, null);
    }
  }

  close(): void {
    this.closed = true;
    for (const stream of [...this.sources.keys()]) this.stopStream(stream);
  }

  private startStream(stream: string): void {
    if (this.sources.has(stream)) return;
    const source = new this.Source(fixtureStreamUrl(stream, this.speed));
    source.onmessage = (ev) => this.onmessage?.(ev);
    source.onerror = () => {
      // EventSource would silently reconnect and restart the replay: surface the failure instead
      this.stopStream(stream);
      this.onerror?.(new Event("error"));
    };
    this.sources.set(stream, source);
  }

  private stopStream(stream: string): void {
    this.sources.get(stream)?.close();
    this.sources.delete(stream);
  }

  private reply(id: number, result: unknown): void {
    // Asynchronous, like a server answer; the manager treats any message as proof of life
    setTimeout(() => !this.closed && this.onmessage?.(new MessageEvent("message", { data: JSON.stringify({ result, id }) })), 0);
  }
}
