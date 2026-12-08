import { describe, test, expect } from "vitest";
import {
  BASE_LOCKOUT_MS,
  createLoginRateLimiter,
  FORGET_AFTER_MS,
  MAX_ATTEMPTS,
  MAX_LOCKOUT_MS,
  MAX_TRACKED,
} from "./loginRateLimiter";

const fail = (limiter: ReturnType<typeof createLoginRateLimiter>, key: string, times: number, now: number) => {
  for (let attempt = 0; attempt < times; attempt++) limiter.recordFailure(key, now);
};

describe("createLoginRateLimiter", () => {
  test("allows attempts until the fifth failure, then locks for the base duration", () => {
    const limiter = createLoginRateLimiter();

    fail(limiter, "ip", MAX_ATTEMPTS - 1, 0);
    expect(limiter.retryAfterMs("ip", 0)).toBe(0);

    limiter.recordFailure("ip", 0);
    expect(limiter.retryAfterMs("ip", 0)).toBe(BASE_LOCKOUT_MS);
    expect(limiter.retryAfterMs("ip", BASE_LOCKOUT_MS - 1)).toBe(1);
    expect(limiter.retryAfterMs("ip", BASE_LOCKOUT_MS)).toBe(0);
  });

  test("doubles the lockout each time, up to the maximum", () => {
    const limiter = createLoginRateLimiter();
    const lockouts: number[] = [];
    let now = 0;

    for (let attempt = 0; attempt < 6; attempt++) {
      fail(limiter, "ip", MAX_ATTEMPTS, now);
      const lockout = limiter.retryAfterMs("ip", now);
      lockouts.push(lockout / 60_000);
      now += lockout;
    }

    expect(lockouts).toEqual([1, 2, 4, 5, 5, 5]);
    expect(MAX_LOCKOUT_MS).toBe(5 * 60_000);
  });

  test("a successful login forgets earlier failures and lockouts", () => {
    const limiter = createLoginRateLimiter();
    fail(limiter, "ip", MAX_ATTEMPTS * 2, 0);
    limiter.recordSuccess("ip");

    fail(limiter, "ip", MAX_ATTEMPTS, 0);

    expect(limiter.retryAfterMs("ip", 0)).toBe(BASE_LOCKOUT_MS);
  });

  test("tracks each key separately", () => {
    const limiter = createLoginRateLimiter();
    fail(limiter, "attacker", MAX_ATTEMPTS, 0);

    expect(limiter.retryAfterMs("attacker", 0)).toBeGreaterThan(0);
    expect(limiter.retryAfterMs("therapist", 0)).toBe(0);
  });

  test("forgets a key after a day without failures, so its next lockout starts small again", () => {
    const limiter = createLoginRateLimiter();
    fail(limiter, "ip", MAX_ATTEMPTS * 3, 0);

    const later = FORGET_AFTER_MS + MAX_LOCKOUT_MS;
    limiter.recordFailure("other", later);
    expect(limiter.size()).toBe(1);

    fail(limiter, "ip", MAX_ATTEMPTS, later);
    expect(limiter.retryAfterMs("ip", later)).toBe(BASE_LOCKOUT_MS);
  });

  test("keeps a key whose last failure is less than a day old", () => {
    const limiter = createLoginRateLimiter();
    limiter.recordFailure("ip", 0);

    limiter.recordFailure("other", FORGET_AFTER_MS - 1);

    expect(limiter.size()).toBe(2);
  });

  test("a lockout always ends long before the record is forgotten", () => {
    expect(MAX_LOCKOUT_MS).toBeLessThan(FORGET_AFTER_MS);
  });

  test("never tracks more than the maximum number of keys, dropping the least recently failed", () => {
    const limiter = createLoginRateLimiter();
    for (let attempt = 0; attempt <= MAX_TRACKED; attempt++) limiter.recordFailure(`ip-${attempt}`, 0);

    expect(limiter.size()).toBe(MAX_TRACKED);
    fail(limiter, "ip-0", MAX_ATTEMPTS - 1, 0);
    expect(limiter.retryAfterMs("ip-0", 0)).toBe(0);
  });

  test("clear removes every record", () => {
    const limiter = createLoginRateLimiter();
    fail(limiter, "ip", MAX_ATTEMPTS, 0);

    limiter.clear();

    expect(limiter.size()).toBe(0);
    expect(limiter.retryAfterMs("ip", 0)).toBe(0);
  });
});
