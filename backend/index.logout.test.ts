import { describe, test, expect, vi, afterEach, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

const revoked = vi.hoisted(() => new Map<string, Date>());

vi.mock("./utils/revokedSessions", () => ({
  isSessionRevoked: vi.fn(async (jti: string) => revoked.has(jti)),
  revokeSession: vi.fn(async (jti: string, expiresAt: Date) => {
    revoked.set(jti, expiresAt);
  }),
}));

const SECRET = "logout-test-secret";

const loadApp = async () => {
  vi.resetModules();
  vi.stubEnv("JWT_SECRET", SECRET);
  vi.stubEnv("THERAPIST_USERNAME", "therapist");
  vi.stubEnv("THERAPIST_PASSWORD", "correct horse");
  return (await import("./index")).default;
};

const logIn = async (app: Awaited<ReturnType<typeof loadApp>>) => {
  const res = await request(app)
    .post("/auth/login")
    .send({ username: "therapist", password: "correct horse" })
    .expect(200);
  return res.body.token as string;
};

describe("POST /auth/logout", () => {
  beforeEach(() => {
    revoked.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("a copied token stops working on the server once the session is locked", async () => {
    const app = await loadApp();
    const token = await logIn(app);
    const copiedToken = token;

    await request(app).get("/auth/client-ip").set("Authorization", `Bearer ${token}`).expect(200);

    await request(app).post("/auth/logout").set("Authorization", `Bearer ${token}`).expect(204);

    await request(app)
      .get("/auth/client-ip")
      .set("Authorization", `Bearer ${copiedToken}`)
      .expect(401);
  });

  test("remembers the revoked token until the time it would have expired", async () => {
    const app = await loadApp();
    const token = await logIn(app);
    const { jti, exp } = jwt.decode(token) as { jti: string; exp: number };

    await request(app).post("/auth/logout").set("Authorization", `Bearer ${token}`).expect(204);

    expect(revoked.get(jti)).toEqual(new Date(exp * 1000));
  });

  test("locking one session leaves another login working", async () => {
    const app = await loadApp();
    const laptop = await logIn(app);
    const phone = await logIn(app);

    await request(app).post("/auth/logout").set("Authorization", `Bearer ${laptop}`).expect(204);

    await request(app).get("/auth/client-ip").set("Authorization", `Bearer ${phone}`).expect(200);
  });

  test("requires a valid token", async () => {
    const app = await loadApp();

    await request(app).post("/auth/logout").expect(401);
  });

  test("rejects tokens issued before sessions had IDs", async () => {
    const app = await loadApp();
    const oldToken = jwt.sign({ authenticated: true }, SECRET, { expiresIn: "8h" });

    await request(app).get("/auth/client-ip").set("Authorization", `Bearer ${oldToken}`).expect(401);
  });
});
