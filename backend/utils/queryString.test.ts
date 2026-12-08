import { describe, test, expect } from "vitest";
import { queryString } from "./queryString";

describe("queryString", () => {
  test("returns a single string value", () => {
    expect(queryString("a@b.com")).toBe("a@b.com");
  });

  test.each([
    ["a repeated parameter", ["a@b.com", "c@d.com"]],
    ["a nested object", { nested: "a@b.com" }],
    ["a missing parameter", undefined],
  ])("returns undefined for %s", (_label, value) => {
    expect(queryString(value)).toBeUndefined();
  });
});
