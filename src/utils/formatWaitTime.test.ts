import { describe, test, expect } from "vitest";
import { formatWaitTime } from "./formatWaitTime";

describe("formatWaitTime", () => {
  test.each([
    [0, "0 seconds"],
    [1, "1 second"],
    [45, "45 seconds"],
    [60, "1 minute"],
    [61, "1 minute 1 second"],
    [90, "1 minute 30 seconds"],
    [120, "2 minutes"],
    [299, "4 minutes 59 seconds"],
    [300, "5 minutes"],
  ])("%i seconds reads as %s", (seconds, text) => {
    expect(formatWaitTime(seconds)).toBe(text);
  });

  test("rounds part-seconds up and never goes below zero", () => {
    expect(formatWaitTime(0.2)).toBe("1 second");
    expect(formatWaitTime(-5)).toBe("0 seconds");
  });
});
