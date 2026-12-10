import { describe, test, expect, vi, afterEach, beforeEach } from "vitest";
import request from "supertest";

const FRONTEND = "https://therapy.example.com";

const loadApp = async (nodeEnv: "development" | "production") => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("FRONTEND_BASE_URL", FRONTEND);
  vi.stubEnv("JWT_SECRET", "cors-test-secret");
  vi.stubEnv("THERAPIST_USERNAME", "therapist");
  vi.stubEnv("THERAPIST_PASSWORD", "correct horse");
  return (await import("./index")).default;
};

const tryLogin = (app: Awaited<ReturnType<typeof loadApp>>, origin?: string) => {
  const req = request(app).post("/auth/login").send({ username: "wrong", password: "wrong" });
  return origin ? req.set("Origin", origin) : req;
};

describe("CORS", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("in development, a frontend on any localhost port reaches the API", async () => {
    const app = await loadApp("development");

    for (const origin of ["http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:4173"]) {
      const res = await tryLogin(app, origin).expect(401);
      expect(res.headers["access-control-allow-origin"]).toBe(origin);
    }
  });

  test("answers a refused origin with 403, not 500, and never runs the route", async () => {
    const app = await loadApp("development");

    const res = await tryLogin(app, "https://evil.example.com").expect(403);

    expect(res.body).toEqual({ error: "Origin not allowed" });
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("in production, only the configured frontend is allowed", async () => {
    const app = await loadApp("production");

    const allowed = await tryLogin(app, FRONTEND).expect(401);
    expect(allowed.headers["access-control-allow-origin"]).toBe(FRONTEND);

    await tryLogin(app, "http://localhost:5173").expect(403);
    await tryLogin(app, "http://localhost:5174").expect(403);
  });

  test("still allows requests with no Origin, such as server-to-server calls", async () => {
    const app = await loadApp("production");

    await tryLogin(app).expect(401);
  });
});
