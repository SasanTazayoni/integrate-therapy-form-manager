import { describe, test, expect } from "vitest";
import { recordFromKeys, withAffixes } from "./recordFromKeys";

describe("recordFromKeys", () => {
  test("builds an object with one entry per key, in key order", () => {
    const record = recordFromKeys(["a", "b"] as const, (key) => key.toUpperCase());

    expect(record).toEqual({ a: "A", b: "B" });
    expect(Object.keys(record)).toEqual(["a", "b"]);
  });

  test("passes each key's position, for pairing keys with results fetched in the same order", () => {
    expect(recordFromKeys(["a", "b", "c"] as const, (_key, index) => index * 10)).toEqual({ a: 0, b: 10, c: 20 });
  });
});

describe("withAffixes", () => {
  test("wraps every key in the prefix and suffix and keeps the values", () => {
    expect(withAffixes({ ed: 31, ab: 58 }, "ysq_", "_score")).toEqual({ ysq_ed_score: 31, ysq_ab_score: 58 });
  });
});
