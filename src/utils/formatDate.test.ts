import { describe, test, expect, vi } from "vitest";
import { formatDate, formatDateOnly } from "./formatDate";

describe("formatDate", () => {
  test("returns empty string if input is undefined", () => {
    expect(formatDate()).toBe("");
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
  });

  test("formats a date far in the past", () => {
    const isoDate = "1900-03-15T00:00:00Z";
    const expected = new Date(isoDate).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    expect(formatDate(isoDate)).toBe(expected);
  });

  test("formats a date far in the future", () => {
    const isoDate = "2099-12-31T00:00:00Z";
    const expected = new Date(isoDate).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    expect(formatDate(isoDate)).toBe(expected);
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
