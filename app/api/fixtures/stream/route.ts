import { clampSpeed } from "@/lib/fixtures/player";
import { fixturesEnabled, loadRecording } from "@/lib/fixtures/server";
import { replayStream } from "@/lib/fixtures/stream";

// FIXTURES=1 only: replays one recorded WebSocket stream as server-sent events (T05)
export async function GET(request: Request) {
  if (!fixturesEnabled()) return Response.json({ error: "fixtures mode is off" }, { status: 404 });

  const params = new URL(request.url).searchParams;
  const stream = params.get("stream");
  if (!stream) return Response.json({ error: "stream is required" }, { status: 400 });
  const speed = clampSpeed(Number(params.get("speed") ?? process.env.FIXTURES_SPEED ?? 1));

  let recording;
  try {
    recording = loadRecording();
  } catch (error) {
    return Response.json({ error: `cannot read the recording: ${String(error)}` }, { status: 500 });
  }
  if (!recording.ws.some((e) => e.stream === stream)) {
    return Response.json({ error: `stream ${stream} is not in the recording` }, { status: 404 });
  }

  return new Response(replayStream(recording, stream, speed), {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
