import { parseKlineEvent } from "@/lib/exchange/binance/kline-stream";
import type { Candle, TF } from "@/lib/types";
import { mergeHistoryWithBuffer, upsertCandle } from "./merge-candles";

export type FeedStatus = "connecting" | "live" | "disconnected" | "error";

/** The slice of the browser WebSocket the feed relies on (so tests can pass a fake). */
export interface SocketLike {
  onmessage: ((ev: MessageEvent) => void) | null;
  onclose: ((ev: CloseEvent) => void) | null;
  onerror: ((ev: Event) => void) | null;
  close(): void;
}

export interface CandleFeedOptions {
  symbol: string;
  tf: TF;
  streamUrl: string;
  createSocket: (url: string) => SocketLike;
  fetchHistory: () => Promise<Candle[]>;
  /** Called once with the merged series, then never again for this feed. */
  onSnapshot: (candles: Candle[]) => void;
  /** Called for each live event after the snapshot. */
  onUpdate: (candle: Candle) => void;
  onStatus: (status: FeedStatus) => void;
}

/**
 * Candle loading flow of PRD §5 «Загрузка и обновление», steps 1–4: subscribe first and buffer
 * events, then load history, merge by openTime and go live. Reconnecting and gap repair
 * (step 6) belong to ticket 04.
 */
export class CandleFeed {
  private socket: SocketLike | null = null;
  private buffer: Candle[] = [];
  private series: Candle[] | null = null;
  private stopped = false;
  private failed = false;

  constructor(private readonly opts: CandleFeedOptions) {}

  start(): void {
    const { opts } = this;
    opts.onStatus("connecting");
    const socket = opts.createSocket(opts.streamUrl);
    this.socket = socket;
    socket.onmessage = (ev) => this.handleMessage(ev.data);
    socket.onclose = () => this.reportFailure("disconnected");
    socket.onerror = () => this.reportFailure("error");

    opts.fetchHistory().then(
      (history) => {
        if (this.stopped) return;
        const merged = mergeHistoryWithBuffer(history, this.buffer);
        this.buffer = [];
        this.series = merged;
        opts.onSnapshot(merged);
        // The socket may have died while history was loading: keep that status, never claim «live»
        if (!this.failed) opts.onStatus("live");
      },
      () => {
        this.reportFailure("error");
        this.closeSocket(); // nothing to merge the buffer into, so stop buffering
      },
    );
  }

  stop(): void {
    this.stopped = true;
    this.closeSocket();
  }

  private closeSocket(): void {
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onmessage = socket.onclose = socket.onerror = null;
      socket.close();
    }
  }

  /** The first failure wins: an `error` event is followed by `close`, which must not overwrite it. */
  private reportFailure(status: FeedStatus): void {
    if (this.stopped || this.failed) return;
    this.failed = true;
    this.opts.onStatus(status);
  }

  private handleMessage(data: unknown): void {
    if (this.stopped) return;
    let json: unknown;
    try {
      json = typeof data === "string" ? JSON.parse(data) : data;
    } catch {
      return;
    }
    const update = parseKlineEvent(json);
    if (!update || update.symbol !== this.opts.symbol || update.tf !== this.opts.tf) return;
    if (this.series === null) {
      this.buffer.push(update.candle);
      return;
    }
    this.series = upsertCandle(this.series, update.candle);
    this.opts.onUpdate(update.candle);
  }
}
