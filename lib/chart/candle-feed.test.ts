import { describe, expect, test } from "vitest";
import rest from "@/fixtures/binance/klines-BTCUSDT-5m.json";
import stream from "@/fixtures/binance/kline-stream-BTCUSDT-5m.json";
import { parseKlineRows } from "@/lib/exchange/binance/klines";
import type { Candle } from "@/lib/types";
import { CandleFeed, type FeedStatus, type SocketLike } from "./candle-feed";

class FakeSocket implements SocketLike {
  onmessage: SocketLike["onmessage"] = null;
  onclose: SocketLike["onclose"] = null;
  onerror: SocketLike["onerror"] = null;
  closed = false;
  close() { this.closed = true; }
  emit(payload: unknown) { this.onmessage?.(new MessageEvent("message", { data: JSON.stringify(payload) })); }
}

const history = parseKlineRows(rest.rows, rest.fetchedAt);

function setup(fetchHistory: () => Promise<Candle[]>) {
  const socket = new FakeSocket();
  const log = { snapshots: [] as Candle[][], updates: [] as Candle[], statuses: [] as FeedStatus[] };
  const feed = new CandleFeed({
    symbol: "BTCUSDT", tf: "5m", streamUrl: "wss://example/stream",
    createSocket: () => socket, fetchHistory,
    onSnapshot: (c) => log.snapshots.push(c), onUpdate: (c) => log.updates.push(c),
    onStatus: (s) => log.statuses.push(s),
  });
  return { socket, log, feed };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("CandleFeed", () => {
  test("a candle closing during the history load is not lost", async () => {
    let resolveHistory!: (c: Candle[]) => void;
    const { socket, log, feed } = setup(() => new Promise((r) => (resolveHistory = r)));
    feed.start();
    // Stream events arrive while the REST request is still in flight
    for (const e of stream.events) socket.emit(e);
    expect(log.snapshots).toHaveLength(0);

    resolveHistory(history);
    await tick();

    expect(log.snapshots).toHaveLength(1);
    const snap = log.snapshots[0];
    expect(snap).toHaveLength(31);
    expect(snap[29].closed).toBe(true);
    expect(snap[29].c).toBe(Number(stream.events[3].k.c));
    expect(snap[30].t).toBe(stream.events[4].k.t);
    expect(log.statuses).toEqual(["connecting", "live"]);
    expect(log.updates).toHaveLength(0);
  });

  test("after the snapshot every event goes to onUpdate", async () => {
    const { socket, log, feed } = setup(() => Promise.resolve(history));
    feed.start();
    await tick();
    socket.emit(stream.events[3]);
    socket.emit(stream.events[4]);
    expect(log.updates.map((c) => c.t)).toEqual([stream.events[3].k.t, stream.events[4].k.t]);
  });

  test("ignores other symbols, other timeframes and non-kline frames", async () => {
    const { socket, log, feed } = setup(() => Promise.resolve(history));
    feed.start();
    await tick();
    socket.emit({ ...stream.events[0], s: "ETHUSDT" });
    socket.emit({ ...stream.events[0], k: { ...stream.events[0].k, i: "15m" } });
    socket.emit({ result: null, id: 1 });
    socket.onmessage?.(new MessageEvent("message", { data: "not json" }));
    expect(log.updates).toHaveLength(0);
  });

  test("a failed history request reports an error", async () => {
    const { log, feed } = setup(() => Promise.reject(new Error("503")));
    feed.start();
    await tick();
    expect(log.statuses).toEqual(["connecting", "error"]);
    expect(log.snapshots).toHaveLength(0);
  });

  test("a closed socket reports disconnected", async () => {
    const { socket, log, feed } = setup(() => Promise.resolve(history));
    feed.start();
    await tick();
    socket.onclose?.(new CloseEvent("close"));
    expect(log.statuses.at(-1)).toBe("disconnected");
  });

  test("a socket that dies while history loads never reports live", async () => {
    let resolveHistory!: (c: Candle[]) => void;
    const { socket, log, feed } = setup(() => new Promise((r) => (resolveHistory = r)));
    feed.start();
    socket.onclose?.(new CloseEvent("close"));
    resolveHistory(history);
    await tick();
    expect(log.snapshots).toHaveLength(1); // the loaded history is still shown
    expect(log.statuses).toEqual(["connecting", "disconnected"]);
  });

  test("an error event is not overwritten by the close that follows it", async () => {
    const { socket, log, feed } = setup(() => Promise.resolve(history));
    feed.start();
    await tick();
    socket.onerror?.(new Event("error"));
    socket.onclose?.(new CloseEvent("close"));
    expect(log.statuses).toEqual(["connecting", "live", "error"]);
  });

  test("a failed history request closes the socket", async () => {
    const { socket, feed } = setup(() => Promise.reject(new Error("503")));
    feed.start();
    await tick();
    expect(socket.closed).toBe(true);
  });

  test("stop closes the socket and silences late callbacks", async () => {
    let resolveHistory!: (c: Candle[]) => void;
    const { socket, log, feed } = setup(() => new Promise((r) => (resolveHistory = r)));
    feed.start();
    feed.stop();
    resolveHistory(history);
    await tick();
    expect(socket.closed).toBe(true);
    expect(log.snapshots).toHaveLength(0);
    expect(log.statuses).toEqual(["connecting"]);
  });
});
