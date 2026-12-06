import { describe, test, expect } from "vitest";
import { DEFAULT_TRUST_PROXY_HOPS, parseTrustProxyHops } from "./trustProxy";

describe("parseTrustProxyHops", () => {
  test("defaults to one hop when not set", () => {
    expect(parseTrustProxyHops(undefined)).toBe(DEFAULT_TRUST_PROXY_HOPS);
    expect(parseTrustProxyHops("  ")).toBe(DEFAULT_TRUST_PROXY_HOPS);
    expect(DEFAULT_TRUST_PROXY_HOPS).toBe(1);
  });

  test.each([
    ["0", 0],
    ["2", 2],
  ])("reads %s as %i", (value, hops) => {
    expect(parseTrustProxyHops(value)).toBe(hops);
  });

  test.each(["-1", "1.5", "true", "abc"])("rejects %s", (value) => {
    expect(() => parseTrustProxyHops(value)).toThrow(/TRUST_PROXY_HOPS/);
  });
});
