import { describe, test, expect } from "vitest";
import { isProduction } from "./environment";

describe("isProduction", () => {
  test.each([
    ["production", true],
    ["development", false],
    ["test", false],
    [undefined, false],
  ])("NODE_ENV=%j is production: %s", (value, expected) => {
    expect(isProduction({ NODE_ENV: value })).toBe(expected);
  });

  test("reads process.env when no environment is passed", () => {
    expect(isProduction()).toBe(process.env.NODE_ENV === "production");
  });
});
