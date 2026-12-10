import { describe, test, expect } from "vitest";
import { isAllowedOrigin, originNotAllowedError } from "./corsOrigin";

const FRONTEND = "https://therapy.example.com";

describe("isAllowedOrigin", () => {
  test("always allows the configured frontend", () => {
    expect(isAllowedOrigin(FRONTEND, FRONTEND, false)).toBe(true);
    expect(isAllowedOrigin(FRONTEND, FRONTEND, true)).toBe(true);
  });

  test.each([
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:4173",
    "http://127.0.0.1:5173",
    "http://[::1]:5173",
    "http://localhost",
  ])("allows the local dev origin %s in development", (origin) => {
    expect(isAllowedOrigin(origin, FRONTEND, true)).toBe(true);
  });

  test("allows no localhost origin in production", () => {
    expect(isAllowedOrigin("http://localhost:5173", FRONTEND, false)).toBe(false);
    expect(isAllowedOrigin("http://localhost:5174", FRONTEND, false)).toBe(false);
  });

  test.each([
    ["another site", "https://evil.example.com"],
    ["a look-alike host", "http://localhost.evil.com:5173"],
    ["a subdomain of localhost-looking hosts", "http://evil.localhost.example:5173"],
    ["https on localhost", "https://localhost:5173"],
    ["an origin with a path", "http://localhost:5173/path"],
    ["a malformed value", "not a url"],
    ["the literal string null", "null"],
  ])("refuses %s even in development", (_, origin) => {
    expect(isAllowedOrigin(origin, FRONTEND, true)).toBe(false);
  });
});

describe("originNotAllowedError", () => {
  test("is a 403 with a clear message", () => {
    const error = originNotAllowedError();

    expect(error.status).toBe(403);
    expect(error.message).toBe("Origin not allowed");
  });
});
