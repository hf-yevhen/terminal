// `bun run fixtures:record [--minutes 30] [--out fixtures/recording.jsonl]`
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { recordSession } from "@/lib/fixtures/record-session";
import { serializeRecording } from "@/lib/fixtures/recording";
import { BINANCE_REST } from "@/lib/exchange/binance/endpoints";
import { TARGET } from "./fixtures-targets";

const { values } = parseArgs({
  options: {
    minutes: { type: "string", default: "30" },
    out: { type: "string", default: "fixtures/recording.jsonl" },
  },
});
const minutes = Number(values.minutes);
if (!Number.isFinite(minutes) || minutes <= 0) throw new Error(`--minutes must be positive, got ${values.minutes}`);
const out = resolve(values.out!);

// Server-side base, like the app itself: BINANCE_WS is the WS base for both (PRD App. C)
const wsBase = process.env.BINANCE_WS ?? "wss://fstream.binance.com";

const controller = new AbortController();
process.on("SIGINT", () => {
  console.log("\nstopping early, saving what was recorded…");
  controller.abort();
});

console.log(`recording ${minutes} min from ${BINANCE_REST} and ${wsBase} into ${out}`);
const started = Date.now();
const ticker = setInterval(() => {
  console.log(`  ${Math.round((Date.now() - started) / 60_000)} / ${minutes} min`);
}, 60_000);

const recording = await recordSession({
  target: TARGET, restBase: BINANCE_REST, wsBase, minutes, signal: controller.signal,
  log: (line) => console.log(line),
  fetchJson: async (url) => {
    const res = await fetch(url);
    return { status: res.status, body: await res.json() };
  },
  openSocket: (url, handlers) => {
    const ws = new WebSocket(url);
    ws.onmessage = (ev) => handlers.onMessage(String(ev.data));
    ws.onclose = () => handlers.onClose();
    ws.onerror = () => console.warn(`websocket error on ${url}`);
    return { close: () => ws.close() };
  },
});
clearInterval(ticker);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, serializeRecording(recording));
console.log(`saved ${recording.rest.length} REST responses and ${recording.ws.length} WS messages (${Math.round(recording.durationMs / 1000)} s)`);
