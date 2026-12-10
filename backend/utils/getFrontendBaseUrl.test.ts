import { describe, test, expect } from "vitest";
import { getFrontendBaseUrl, LOCALHOST_FALLBACK } from "./getFrontendBaseUrl";

describe("getFrontendBaseUrl", () => {
  test("returns just the origin of the configured frontend, without a path or trailing slash", () => {
    expect(getFrontendBaseUrl({ FRONTEND_BASE_URL: "https://example.com/some/path/" })).toBe("https://example.com");
  });

  test("keeps a non-default port", () => {
    expect(getFrontendBaseUrl({ FRONTEND_BASE_URL: "http://localhost:4173" })).toBe("http://localhost:4173");
  });

  test.each([undefined, "", "   "])("falls back to the local dev frontend when FRONTEND_BASE_URL is %j", (value) => {
    expect(getFrontendBaseUrl({ FRONTEND_BASE_URL: value })).toBe(LOCALHOST_FALLBACK);
  });

  test("reads process.env when no environment is passed", () => {
    const previous = process.env.FRONTEND_BASE_URL;
    process.env.FRONTEND_BASE_URL = "https://forms.example.com";
    try {
      expect(getFrontendBaseUrl()).toBe("https://forms.example.com");
    } finally {
      if (previous === undefined) delete process.env.FRONTEND_BASE_URL;
      else process.env.FRONTEND_BASE_URL = previous;
    }
  });
});
