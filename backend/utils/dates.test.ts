import { describe, test, expect } from "vitest";
import { parseDateOfBirth, toIsoDate } from "./dates";

describe("parseDateOfBirth", () => {
  const today = new Date("2026-12-05T10:00:00Z");

  test("accepts a YYYY-MM-DD date and returns midnight UTC", () => {
    expect(parseDateOfBirth("1990-05-10", today)).toEqual(new Date("1990-05-10T00:00:00.000Z"));
  });

  test("accepts the earliest and latest allowed dates", () => {
    expect(parseDateOfBirth("1900-01-01", today)).not.toBeNull();
    expect(parseDateOfBirth("2026-12-05", today)).not.toBeNull();
  });

  test.each([
    ["a date in the future", "2026-12-06"],
    ["a date before 1900", "1899-12-31"],
    ["a day that does not exist", "2023-02-30"],
    ["a month that does not exist", "1990-13-01"],
    ["a full timestamp", "1990-05-10T00:00:00Z"],
    ["another format", "10/05/1990"],
    ["an empty string", ""],
    ["a non-string", 19900510],
    ["nothing", undefined],
  ])("rejects %s", (_label, input) => {
    expect(parseDateOfBirth(input, today)).toBeNull();
  });
});

describe("toIsoDate", () => {
  test("gives the YYYY-MM-DD date that a date input and parseDateOfBirth expect", () => {
    const stored = new Date("1990-05-10T00:00:00.000Z");
    expect(toIsoDate(stored)).toBe("1990-05-10");
    expect(parseDateOfBirth(toIsoDate(stored), new Date("2026-12-05T10:00:00Z"))).toEqual(stored);
  });
});
