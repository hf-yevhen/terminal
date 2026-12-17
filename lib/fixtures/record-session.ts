import { DEFAULTS } from "@/config/defaults";
import { Recorder, type Recording } from "./recording";

/** What to record: REST requests once at the start, WS streams for the whole session. */
export interface Target {
  rest: { path: string; params: Record<string, string> }[];
  streams: { route: "market" | "public"; name: string }[];
}

export interface SocketHandlers {
  onMessage: (text: string) => void;
  onClose: () => void;
}

export interface RecordSessionOptions {
  target: Target;
  restBase: string;
  wsBase: string;
  minutes: number;
  signal?: AbortSignal;
  fetchJson: (url: string) => Promise<{ status: number; body: unknown }>;
  openSocket: (url: string, handlers: SocketHandlers) => { close: () => void };
  log?: (line: string) => void;
}

/**
 * Records the target's WebSocket streams for `minutes` and its REST responses at the start.
 * The sockets are opened first, so nothing that arrives while REST is loading is lost — the
 * same subscribe-then-load order as PRD §5. A socket that drops is reopened.
 */
export async function recordSession(opts: RecordSessionOptions): Promise<Recording> {
  const { target, log = () => {} } = opts;
  const recorder = new Recorder();
  const sockets = new Set<{ close: () => void }>();
  let finished = false;

  const open = (route: string, name: string): void => {
    const url = `${opts.wsBase.replace(/\/$/, "")}/${route}/ws/${name}`;
    const socket = opts.openSocket(url, {
      onMessage: (text) => {
        let data: unknown;
        try {
          data = JSON.parse(text);
        } catch {
          return; // not a data message
        }
        recorder.ws(name, data);
      },
      onClose: () => {
        sockets.delete(socket);
        if (finished) return;
        log(`${name}: socket closed, reopening`);
        setTimeout(() => !finished && open(route, name), DEFAULTS.fixtures.socketReopenMs);
      },
    });
    sockets.add(socket);
  };
  for (const s of target.streams) open(s.route, s.name);

  try {
    for (const r of target.rest) {
      const query = new URLSearchParams(r.params).toString();
      const url = `${opts.restBase.replace(/\/$/, "")}${r.path}${query ? `?${query}` : ""}`;
      const { status, body } = await opts.fetchJson(url);
      // A recording without its REST history cannot be replayed: fail instead of saving it
      if (status !== 200) throw new Error(`REST ${r.path} ${query} answered ${status}`);
      recorder.rest(r.path, r.params, status, body);
      log(`REST ${r.path} ${query} -> ${status}`);
    }

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, opts.minutes * 60_000);
      opts.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  } finally {
    finished = true;
    for (const socket of sockets) socket.close();
  }
  return recorder.finish();
}
