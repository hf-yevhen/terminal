import type { Recording, RestEntry } from "./recording";

export interface ReplayedRest { status: number; at: number; body: unknown }

const KLINES = "/fapi/v1/klines";

function sameParams(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => a[k] === b[k]);
}

/**
 * Answers one REST request from a recording: an exact match on path and params, except klines,
 * which match on symbol and interval and are cut to the requested `limit` / `endTime`. Returns
 * null when the request was not recorded.
 */
export function replayRest(
  recording: Recording, path: string, params: Record<string, string>,
): ReplayedRest | null {
  const exact = recording.rest.find((e) => e.path === path && sameParams(e.params, params));
  if (exact) return { status: exact.status, at: exact.at, body: exact.body };
  if (path !== KLINES) return null;

  const recorded = recording.rest.find(
    (e: RestEntry) => e.path === KLINES && e.params.symbol === params.symbol
      && e.params.interval === params.interval && Array.isArray(e.body),
  );
  if (!recorded) return null;

  let rows = recorded.body as unknown[][];
  if (params.endTime !== undefined) rows = rows.filter((r) => Number(r[0]) <= Number(params.endTime));
  const limit = Number(params.limit);
  if (Number.isInteger(limit) && limit > 0) rows = rows.slice(-limit);
  return { status: recorded.status, at: recorded.at, body: rows };
}
