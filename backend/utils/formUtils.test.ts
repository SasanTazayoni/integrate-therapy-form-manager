import { describe, test, expect } from "vitest";
import { FormStatus } from "../generated/prisma/client";
import { isTokenExpired, isFormTokenUsable } from "./formUtils";

describe("isTokenExpired", () => {
  test("returns true if the token is before now", () => {
    expect(isTokenExpired(new Date(Date.now() - 1000))).toBe(true);
  });

  test("returns false if the token is in the future", () => {
    expect(isTokenExpired(new Date(Date.now() + 1000))).toBe(false);
  });
});

describe("isFormTokenUsable", () => {
  const future = () => new Date(Date.now() + 1000);

  test("returns true for a pending form whose link has not expired", () => {
    expect(isFormTokenUsable({ status: FormStatus.pending, token_expires_at: future() })).toBe(true);
  });

  test("returns false for a pending form whose link has expired", () => {
    expect(
      isFormTokenUsable({ status: FormStatus.pending, token_expires_at: new Date(Date.now() - 1000) })
    ).toBe(false);
  });

  test.each([FormStatus.submitted, FormStatus.revoked, FormStatus.expired])(
    "returns false for a %s form",
    (status) => {
      expect(isFormTokenUsable({ status, token_expires_at: future() })).toBe(false);
    }
  );

  test("treats a link expiring exactly now as still usable", () => {
    const now = new Date();
    expect(isFormTokenUsable({ status: FormStatus.pending, token_expires_at: now }, now)).toBe(true);
  });
});
