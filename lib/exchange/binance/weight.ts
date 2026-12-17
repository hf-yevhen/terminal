import { DEFAULTS } from "@/config/defaults";

const HEADER = "x-mbx-used-weight-1m";

/**
 * Basic REST weight tracking (PRD §2): remembers the last `X-MBX-USED-WEIGHT-1M` Binance
 * reported and a back-off window after HTTP 429/418. The full rate limiter comes with ticket 04.
 */
export class WeightTracker {
  usedWeight1m = 0;
  blockedUntil = 0;

  record(headers: Headers): void {
    const used = Number(headers.get(HEADER));
    if (headers.has(HEADER) && Number.isFinite(used)) {
      this.usedWeight1m = used;
    }
  }

  /** Stop sending requests for `retryAfterSec` (Retry-After of a 429/418, `rest.defaultBackoffSec` if absent). */
  blockFor(retryAfterSec: number | null, nowMs: number): void {
    const sec = retryAfterSec !== null && retryAfterSec > 0 ? retryAfterSec : DEFAULTS.rest.defaultBackoffSec;
    this.blockedUntil = Math.max(this.blockedUntil, nowMs + sec * 1000);
  }

  isBlocked(nowMs: number): boolean {
    return nowMs < this.blockedUntil;
  }

  retryAfterSec(nowMs: number): number {
    return Math.max(0, Math.ceil((this.blockedUntil - nowMs) / 1000));
  }
}

export const weightTracker = new WeightTracker();
