import { describe, test, expect, vi, afterEach } from "vitest";

const VALID = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://user:pass@host/db",
  JWT_SECRET: "j".repeat(32),
  THERAPIST_USERNAME: "therapist",
  THERAPIST_PASSWORD: "p".repeat(16),
  RESEND_API_KEY: "re_key",
  FROM_EMAIL: "forms@example.com",
  FRONTEND_BASE_URL: "https://forms.example.com",
};

const load = async (env: Record<string, string>) => {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  await import("./startupChecks");
};

describe("startupChecks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("lets the server start with a valid configuration", async () => {
    await expect(load(VALID)).resolves.toBeUndefined();
  });

  test("stops the server from starting when the configuration is invalid", async () => {
    await expect(load({ ...VALID, THERAPIST_PASSWORD: "short" })).rejects.toThrow(
      /THERAPIST_PASSWORD must be at least 16 characters/
    );
  });
});
