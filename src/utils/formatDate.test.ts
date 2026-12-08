import { describe, test, expect, vi } from "vitest";
import { formatDate, formatDateOnly } from "./formatDate";

describe("formatDate", () => {
  test("returns empty string if input is undefined or null", () => {
    expect(formatDate()).toBe("");
    expect(formatDate(null)).toBe("");
  });

  test("returns empty string for empty string input", () => {
    expect(formatDate("")).toBe("");
  });

  test("formats a valid ISO string correctly", () => {
    const isoDate = "2025-08-31T12:00:00Z";
    const result = formatDate(isoDate);
    const expected = new Date(isoDate).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    expect(result).toBe(expected);
  });

  test("handles invalid date string gracefully", () => {
    expect(formatDate("invalid-date")).toBe("");
    expect(formatDate(new Date("invalid-date"))).toBe("");
  });

  test("formats a Date object the same as its ISO string", () => {
    const isoDate = "2025-09-01T12:00:00Z";
    expect(formatDate(new Date(isoDate))).toBe(formatDate(isoDate));
  });
});

describe("formatDateOnly", () => {
  test("returns empty string for missing or invalid input", () => {
    expect(formatDateOnly()).toBe("");
    expect(formatDateOnly("")).toBe("");
    expect(formatDateOnly("not-a-date")).toBe("");
  });

  test("formats a stored date of birth in UTC so it never shifts to the day before", () => {
    const spy = vi.spyOn(Date.prototype, "toLocaleDateString");
    const result = formatDateOnly("1990-05-10T00:00:00.000Z");

    expect(spy).toHaveBeenCalledWith(undefined, expect.objectContaining({ timeZone: "UTC" }));
    expect(result).toMatch(/10/);
    expect(result).toMatch(/1990/);
    spy.mockRestore();
  });
});
