import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchExchangeTime } from "./runtime";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fetchExchangeTime", () => {
  it("is our own clock in FIXTURES mode and never calls the network", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("FIXTURES", "1");
    const before = Date.now();
    const time = await fetchExchangeTime();
    expect(time).toBeGreaterThanOrEqual(before);
    expect(time).toBeLessThanOrEqual(Date.now());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
