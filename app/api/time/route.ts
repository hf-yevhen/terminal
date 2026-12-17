import { connection } from "next/server";
import { serverClock } from "@/lib/server/runtime";

// Exchange time as the server knows it, so the browser can measure its own offset (PRD §2)
export async function GET() {
  await connection();
  return Response.json({ exchangeTime: serverClock().exchangeNow() }, { headers: { "Cache-Control": "no-store" } });
}
