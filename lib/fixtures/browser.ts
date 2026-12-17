import type { SocketLike } from "@/lib/chart/candle-feed";
import { FixtureSocket } from "./fixture-socket";

/** Browser-side switch of `FIXTURES=1` (mapped to NEXT_PUBLIC_FIXTURES in next.config.ts). */
export const FIXTURES_ENABLED = process.env.NEXT_PUBLIC_FIXTURES === "1";

/** The socket the chart opens: a real WebSocket, or the recording's replay in FIXTURES mode. */
export function createBrowserSocket(url: string): SocketLike {
  return FIXTURES_ENABLED ? new FixtureSocket(url) : new WebSocket(url);
}
