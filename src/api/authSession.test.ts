import { afterEach, describe, expect, test, vi } from "vitest";
import {
  clearToken,
  expireSession,
  getToken,
  getTokenExpiry,
  hasValidSession,
  lockSession,
  saveToken,
  SESSION_EXPIRED_EVENT,
  SESSION_LOCKED_EVENT,
  TOKEN_KEY,
} from "./authSession";
import { createTestToken } from "../testUtils/createTestToken";

afterEach(() => {
  sessionStorage.clear();
});

describe("token storage", () => {
  test("saves, reads and clears the token", () => {
    saveToken("abc");
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("abc");
    expect(getToken()).toBe("abc");

    clearToken();
    expect(getToken()).toBeNull();
  });
});

describe("getTokenExpiry", () => {
  test("reads exp from the token payload, in milliseconds", () => {
    const now = Date.UTC(2026, 11, 6, 12, 0, 0);
    const token = createTestToken(60, now);

    expect(getTokenExpiry(token)).toBe(now + 60_000);
  });

  test("handles base64url characters in the payload", () => {
    const payload = btoa(JSON.stringify({ exp: 1700000000, note: "??>>" }))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    expect(payload).toMatch(/[-_]/);
    expect(getTokenExpiry(`x.${payload}.y`)).toBe(1700000000 * 1000);
  });

  test.each([
    ["not a JWT", "nonsense"],
    ["an unparseable payload", "x.%%%.y"],
    ["a payload without exp", `x.${btoa(JSON.stringify({ authenticated: true }))}.y`],
    ["a non-numeric exp", `x.${btoa(JSON.stringify({ exp: "soon" }))}.y`],
  ])("returns null for %s", (_label, token) => {
    expect(getTokenExpiry(token)).toBeNull();
  });
});

describe("hasValidSession", () => {
  test("is false when no token is stored", () => {
    expect(hasValidSession()).toBe(false);
  });

  test("is true for an unexpired token", () => {
    saveToken(createTestToken(60));
    expect(hasValidSession()).toBe(true);
  });

  test("is false once the token has expired", () => {
    const now = Date.now();
    saveToken(createTestToken(60, now));

    expect(hasValidSession(now + 59_000)).toBe(true);
    expect(hasValidSession(now + 60_000)).toBe(false);
  });

  test("is false for a token without a readable expiry", () => {
    saveToken("nonsense");
    expect(hasValidSession()).toBe(false);
  });
});

describe("lockSession", () => {
  test("clears the token and announces that the dashboard was locked", () => {
    saveToken(createTestToken());
    const locked = vi.fn();
    const expired = vi.fn();
    window.addEventListener(SESSION_LOCKED_EVENT, locked);
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);

    lockSession();

    expect(getToken()).toBeNull();
    expect(locked).toHaveBeenCalledTimes(1);
    expect(expired).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_LOCKED_EVENT, locked);
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  });
});

describe("expireSession", () => {
  test("clears the token and announces that the session expired", () => {
    saveToken(createTestToken());
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);

    expireSession();

    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });
});
