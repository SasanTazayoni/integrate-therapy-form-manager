export const MAX_ATTEMPTS = 5;
export const BASE_LOCKOUT_MS = 60_000;
export const MAX_LOCKOUT_MS = 60 * 60_000;
export const FORGET_AFTER_MS = 24 * 60 * 60_000;
export const MAX_TRACKED = 10_000;

type AttemptRecord = {
  failures: number;
  lockouts: number;
  lockedUntil: number;
  lastFailureAt: number;
};

export function createLoginRateLimiter() {
  const records = new Map<string, AttemptRecord>();

  const prune = (now: number) => {
    for (const [key, record] of records) {
      if (now - record.lastFailureAt >= FORGET_AFTER_MS) {
        records.delete(key);
      }
    }
  };

  return {
    retryAfterMs(key: string, now: number = Date.now()): number {
      const record = records.get(key);
      return record && record.lockedUntil > now ? record.lockedUntil - now : 0;
    },

    recordFailure(key: string, now: number = Date.now()): void {
      prune(now);
      const record = records.get(key) ?? { failures: 0, lockouts: 0, lockedUntil: 0, lastFailureAt: now };

      record.failures++;
      record.lastFailureAt = now;
      if (record.failures >= MAX_ATTEMPTS) {
        record.failures = 0;
        record.lockouts++;
        record.lockedUntil = now + Math.min(BASE_LOCKOUT_MS * 2 ** (record.lockouts - 1), MAX_LOCKOUT_MS);
      }

      records.delete(key);
      records.set(key, record);
      if (records.size > MAX_TRACKED) {
        records.delete(records.keys().next().value!);
      }
    },

    recordSuccess(key: string): void {
      records.delete(key);
    },

    size: (): number => records.size,

    clear: (): void => records.clear(),
  };
}
