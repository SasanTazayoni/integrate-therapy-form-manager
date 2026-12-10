import { describe, test, expect } from "vitest";
import {
  assertValidEnv,
  findEnvProblems,
  isHttpUrl,
  MIN_JWT_SECRET_LENGTH,
  MIN_THERAPIST_PASSWORD_LENGTH,
} from "./envCheck";

const valid = (overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv => ({
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@host/db",
  JWT_SECRET: "j".repeat(MIN_JWT_SECRET_LENGTH),
  THERAPIST_USERNAME: "therapist",
  THERAPIST_PASSWORD: "p".repeat(MIN_THERAPIST_PASSWORD_LENGTH),
  RESEND_API_KEY: "re_key",
  FROM_EMAIL: "forms@example.com",
  FRONTEND_BASE_URL: "https://forms.example.com",
  ...overrides,
});

describe("findEnvProblems", () => {
  test("accepts a complete production configuration", () => {
    expect(findEnvProblems(valid())).toEqual([]);
  });

  test.each([
    "DATABASE_URL",
    "JWT_SECRET",
    "THERAPIST_USERNAME",
    "THERAPIST_PASSWORD",
    "RESEND_API_KEY",
    "FROM_EMAIL",
  ])("reports %s when it is missing or blank", (name) => {
    expect(findEnvProblems(valid({ [name]: undefined }))).toContain(`${name} is not set`);
    expect(findEnvProblems(valid({ [name]: "   " }))).toContain(`${name} is not set`);
  });

  test("lists every problem at once", () => {
    expect(findEnvProblems({ NODE_ENV: "production" })).toHaveLength(7);
  });

  test("requires FRONTEND_BASE_URL in production only", () => {
    expect(findEnvProblems(valid({ FRONTEND_BASE_URL: undefined }))).toEqual(["FRONTEND_BASE_URL is not set"]);
    expect(findEnvProblems(valid({ NODE_ENV: "development", FRONTEND_BASE_URL: undefined }))).toEqual([]);
  });

  test.each(["development", "production"])("rejects an invalid FRONTEND_BASE_URL in %s", (nodeEnv) => {
    expect(findEnvProblems(valid({ NODE_ENV: nodeEnv, FRONTEND_BASE_URL: "not a url" }))).toEqual([
      "FRONTEND_BASE_URL is not a valid http(s) URL",
    ]);
  });

  test("rejects a FRONTEND_BASE_URL that is not http(s)", () => {
    expect(findEnvProblems(valid({ FRONTEND_BASE_URL: "ftp://forms.example.com" }))).toEqual([
      "FRONTEND_BASE_URL is not a valid http(s) URL",
    ]);
  });

  test("enforces minimum lengths for the JWT secret and therapist password in production", () => {
    const problems = findEnvProblems(
      valid({
        JWT_SECRET: "j".repeat(MIN_JWT_SECRET_LENGTH - 1),
        THERAPIST_PASSWORD: "p".repeat(MIN_THERAPIST_PASSWORD_LENGTH - 1),
      })
    );

    expect(problems).toEqual([
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`,
      `THERAPIST_PASSWORD must be at least ${MIN_THERAPIST_PASSWORD_LENGTH} characters`,
    ]);
  });

  test("does not enforce the minimum lengths outside production", () => {
    expect(
      findEnvProblems(valid({ NODE_ENV: "development", JWT_SECRET: "short", THERAPIST_PASSWORD: "short" }))
    ).toEqual([]);
  });

  test("reports an invalid TRUST_PROXY_HOPS", () => {
    expect(findEnvProblems(valid({ TRUST_PROXY_HOPS: "abc" }))).toEqual([
      'TRUST_PROXY_HOPS must be a whole number of 0 or more, got "abc"',
    ]);
  });

  test.each([undefined, "", "true", "false"])("accepts CRON_ENABLED=%j", (value) => {
    expect(findEnvProblems(valid({ CRON_ENABLED: value }))).toEqual([]);
  });

  test.each(["False", "0", "no", "yes", "TRUE"])(
    "reports CRON_ENABLED=%j, which would quietly leave the clean-up on",
    (value) => {
      expect(findEnvProblems(valid({ CRON_ENABLED: value }))).toEqual(["CRON_ENABLED must be true or false"]);
    }
  );

  test.each([undefined, "", "0 0 * * 0", "0 0 * * *", "*/5 * * * *", "0 0 1 * *"])(
    "accepts CRON_SCHEDULE=%j",
    (value) => {
      expect(findEnvProblems(valid({ CRON_SCHEDULE: value }))).toEqual([]);
    }
  );

  test.each(["weekly", "0 0 * *", "61 0 * * *", "0 25 * * *", " "])(
    "reports the invalid CRON_SCHEDULE %j before the scheduler would crash on it",
    (value) => {
      expect(findEnvProblems(valid({ CRON_SCHEDULE: value }))).toEqual([
        "CRON_SCHEDULE is not a valid cron expression",
      ]);
    }
  );

  test("never includes secret values in the problems it reports", () => {
    const secret = "do-not-print-this";
    const problems = findEnvProblems(valid({ JWT_SECRET: secret, THERAPIST_PASSWORD: secret })).join(" ");

    expect(problems).not.toContain(secret);
  });

  test("reads process.env when no environment is passed", () => {
    expect(Array.isArray(findEnvProblems())).toBe(true);
  });
});

describe("isHttpUrl", () => {
  test.each([
    ["https://forms.example.com", true],
    ["http://localhost:5173", true],
    ["ftp://forms.example.com", false],
    ["forms.example.com", false],
  ])("%s → %s", (value, expected) => {
    expect(isHttpUrl(value)).toBe(expected);
  });
});

describe("assertValidEnv", () => {
  test("does nothing when the configuration is valid", () => {
    expect(() => assertValidEnv(valid())).not.toThrow();
  });

  test("throws one error listing every problem", () => {
    expect(() => assertValidEnv(valid({ JWT_SECRET: undefined, FROM_EMAIL: undefined }))).toThrow(
      "Invalid environment configuration:\n- JWT_SECRET is not set\n- FROM_EMAIL is not set"
    );
  });
});
