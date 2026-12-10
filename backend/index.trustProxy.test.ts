import { describe, test, expect, vi, afterEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("./utils/revokedSessions", () => ({
  isSessionRevoked: vi.fn(async () => false),
}));

const SECRET = "client-ip-test-secret";

const loadApp = async (hops?: string) => {
  vi.resetModules();
  vi.stubEnv("JWT_SECRET", SECRET);
  if (hops !== undefined) vi.stubEnv("TRUST_PROXY_HOPS", hops);
  return (await import("./index")).default;
};

const token = () =>
  jwt.sign({ authenticated: true }, SECRET, { expiresIn: "1h", jwtid: crypto.randomUUID() });

describe("trust proxy and GET /auth/client-ip", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("requires the therapist to be logged in", async () => {
    const app = await loadApp();

    await request(app).get("/auth/client-ip").expect(401);
  });

  test("with the default of one hop, uses the address the proxy added and ignores one the client made up", async () => {
    const app = await loadApp();

    const res = await request(app)
      .get("/auth/client-ip")
      .set("Authorization", `Bearer ${token()}`)
      .set("X-Forwarded-For", "6.6.6.6, 203.0.113.7")
      .expect(200);

    expect(res.body).toEqual({ ip: "203.0.113.7", forwardedFor: "6.6.6.6, 203.0.113.7" });
  });

  test("with two hops, uses the second-to-last address", async () => {
    const app = await loadApp("2");

    const res = await request(app)
      .get("/auth/client-ip")
      .set("Authorization", `Bearer ${token()}`)
      .set("X-Forwarded-For", "6.6.6.6, 203.0.113.7, 10.0.0.2")
      .expect(200);

    expect(res.body.ip).toBe("203.0.113.7");
  });

  test("an invalid TRUST_PROXY_HOPS stops the app from starting", async () => {
    await expect(loadApp("abc")).rejects.toThrow(/TRUST_PROXY_HOPS/);
  });
});
