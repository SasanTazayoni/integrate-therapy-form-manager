import { describe, test, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";
import crypto from "crypto";
import { credentialsMatch, safeCompare } from "./credentials";

let timingSafeEqual: MockInstance<typeof crypto.timingSafeEqual>;
beforeEach(() => {
  timingSafeEqual = vi.spyOn(crypto, "timingSafeEqual");
});
afterEach(() => {
  vi.restoreAllMocks();
});

const expected = { username: "therapist", password: "correct horse battery" };

describe("safeCompare", () => {
  test("matches only identical strings", () => {
    expect(safeCompare("correct horse", "correct horse")).toBe(true);
    expect(safeCompare("correct horsf", "correct horse")).toBe(false);
    expect(safeCompare("", "correct horse")).toBe(false);
    expect(safeCompare("Correct horse", "correct horse")).toBe(false);
  });

  test.each(["x", "correct horse", "a much longer guess than the real password could ever be"])(
    "compares two 32-byte digests whatever the length of the guess (%j), so timing can't reveal the length",
    (guess) => {
      safeCompare(guess, "correct horse");

      const [received, actual] = timingSafeEqual.mock.calls[0]!;
      expect((received as Buffer).length).toBe(32);
      expect((actual as Buffer).length).toBe(32);
    }
  );
});

describe("credentialsMatch", () => {
  test("accepts only the right username and password together", () => {
    expect(credentialsMatch("therapist", "correct horse battery", expected)).toBe(true);
    expect(credentialsMatch("therapist", "wrong", expected)).toBe(false);
    expect(credentialsMatch("someone", "correct horse battery", expected)).toBe(false);
    expect(credentialsMatch("someone", "wrong", expected)).toBe(false);
  });

  test("always checks the password too, so timing can't reveal whether the username was right", () => {
    credentialsMatch("wrong-username", "wrong", expected);

    expect(timingSafeEqual).toHaveBeenCalledTimes(2);
  });
});
