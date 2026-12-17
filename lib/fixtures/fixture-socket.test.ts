import { describe, expect, it, vi } from "vitest";
import { FixtureSocket, fixtureStreamUrl } from "./fixture-socket";

class FakeEventSource {
  static last: FakeEventSource;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    FakeEventSource.last = this;
  }
  close() {
    this.closed = true;
  }
}

describe("fixtureStreamUrl", () => {
  it("maps a Binance stream URL to the replay endpoint, with the speed", () => {
    expect(fixtureStreamUrl("wss://fstream.binance.com/market/ws/btcusdt@kline_5m", 5))
      .toBe("/api/fixtures/stream?stream=btcusdt%40kline_5m&speed=5");
  });

  it("understands combined-stream URLs too", () => {
    expect(fixtureStreamUrl("wss://fstream.binance.com/market/stream?streams=btcusdt@kline_5m", 1))
      .toBe("/api/fixtures/stream?stream=btcusdt%40kline_5m&speed=1");
  });
});

describe("FixtureSocket", () => {
  it("looks like a WebSocket to the feed: messages in, close out", () => {
    const socket = new FixtureSocket("wss://x/market/ws/btcusdt@kline_5m", {
      speed: 20, EventSource: FakeEventSource as unknown as typeof EventSource,
    });
    expect(FakeEventSource.last.url).toBe("/api/fixtures/stream?stream=btcusdt%40kline_5m&speed=20");

    const onmessage = vi.fn();
    socket.onmessage = onmessage;
    FakeEventSource.last.onmessage?.({ data: '{"e":"kline"}' });
    expect(onmessage).toHaveBeenCalledWith(expect.objectContaining({ data: '{"e":"kline"}' }));

    socket.close();
    expect(FakeEventSource.last.closed).toBe(true);
  });

  it("reports a broken replay stream as an error and stops EventSource from retrying", () => {
    const socket = new FixtureSocket("wss://x/market/ws/btcusdt@kline_5m", {
      speed: 1, EventSource: FakeEventSource as unknown as typeof EventSource,
    });
    const onerror = vi.fn();
    socket.onerror = onerror;
    FakeEventSource.last.onerror?.();
    expect(onerror).toHaveBeenCalledTimes(1);
    expect(FakeEventSource.last.closed).toBe(true);
  });
});
