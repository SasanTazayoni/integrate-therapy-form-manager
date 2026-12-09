import { describe, test, expect } from "vitest";
import { recordFromKeys } from "./recordFromKeys";

describe("recordFromKeys", () => {
  test("builds an object with one entry per key, in key order", () => {
    const record = recordFromKeys(["a", "b"] as const, (key) => key.toUpperCase());

    expect(record).toEqual({ a: "A", b: "B" });
    expect(Object.keys(record)).toEqual(["a", "b"]);
  });
});
