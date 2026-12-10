import { describe, test, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { clientIpHandler, loginHandler, logoutHandler, _resetRateLimitForTesting } from "./authController";
import { revokeSession } from "../utils/revokedSessions";

vi.mock("../utils/requiredEnv", () => ({
  getEnvVar: vi.fn((key: string) => {
    if (key === "THERAPIST_USERNAME") return "admin";
    if (key === "THERAPIST_PASSWORD") return "secret";
    if (key === "JWT_SECRET") return "test-secret";
    throw new Error(`Unknown getEnvVar key: ${key}`);
  }),
}));

vi.mock("../utils/revokedSessions", () => ({
  revokeSession: vi.fn(),
}));

vi.mock("jsonwebtoken", () => ({
  default: {
    sign: vi.fn(() => "mocked.jwt.token"),
  },
}));

type MockResponse = {
  status: Mock;
  json: Mock;
};

const mockRes = (): MockResponse => {
  const result = {} as MockResponse;
  result.status = vi.fn().mockReturnValue(result);
  result.json = vi.fn().mockReturnValue(result);
  return result;
};

describe("loginHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetRateLimitForTesting();
  });

  test("returns 200 with a token for correct credentials", () => {
    const req = { body: { username: "admin", password: "secret" } } as unknown as Request;
    const result = mockRes();

    loginHandler(req, result as unknown as Response);

    expect(result.status).not.toHaveBeenCalled();
    expect(result.json).toHaveBeenCalledWith({ token: "mocked.jwt.token" });
  });

  test("gives every login token its own random ID so it can be revoked on its own", () => {
    const req = { body: { username: "admin", password: "secret" } } as unknown as Request;

    loginHandler(req, mockRes() as unknown as Response);
    loginHandler(req, mockRes() as unknown as Response);

    const [first, second] = vi.mocked(jwt.sign).mock.calls.map(
      (call) => call[2] as { expiresIn: string; jwtid: string }
    );
    expect(first?.expiresIn).toBe("8h");
    expect(first?.jwtid).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.jwtid).not.toBe(first?.jwtid);
  });

  test("returns 401 for wrong username", () => {
    const req = { body: { username: "wrong", password: "secret" } } as unknown as Request;
    const result = mockRes();

    loginHandler(req, result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(401);
    expect(result.json).toHaveBeenCalledWith({ error: "Invalid credentials" });
  });

  test("returns 401 for wrong password", () => {
    const req = { body: { username: "admin", password: "wrong" } } as unknown as Request;
    const result = mockRes();

    loginHandler(req, result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(401);
    expect(result.json).toHaveBeenCalledWith({ error: "Invalid credentials" });
  });

  test("returns 401 for empty body", () => {
    const req = { body: {} } as unknown as Request;
    const result = mockRes();

    loginHandler(req, result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(401);
    expect(result.json).toHaveBeenCalledWith({ error: "Invalid credentials" });
  });
});

describe("loginHandler — rate limiting", () => {
  const badReq = (ip: string) =>
    ({ ip, body: { username: "wrong", password: "wrong" } } as unknown as Request);
  const goodReq = (ip: string) =>
    ({ ip, body: { username: "admin", password: "secret" } } as unknown as Request);

  beforeEach(() => {
    vi.clearAllMocks();
    _resetRateLimitForTesting();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns 429 with retryAfter after 5 failed attempts", () => {
    const ip = "1.2.3.4";
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }
    const result = mockRes();
    loginHandler(badReq(ip), result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(429);
    const body = (result.json.mock.calls[0] as [{ error: string; retryAfter: number }])[0];
    expect(body.error).toBe("Too many incorrect attempts");
    expect(body.retryAfter).toBeGreaterThan(0);
    expect(body.retryAfter).toBeLessThanOrEqual(60);
  });

  test("locked IP stays locked until duration elapses", () => {
    vi.useFakeTimers();
    const ip = "2.3.4.5";
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }

    vi.advanceTimersByTime(59_000);
    const midRes = mockRes();
    loginHandler(badReq(ip), midRes as unknown as Response);
    expect(midRes.status).toHaveBeenCalledWith(429);

    vi.advanceTimersByTime(2_000);
    const afterRes = mockRes();
    loginHandler(badReq(ip), afterRes as unknown as Response);
    expect(afterRes.status).toHaveBeenCalledWith(401);
  });

  test("successful login clears the failed attempt counter", () => {
    const ip = "3.4.5.6";
    for (let attempt = 0; attempt < 4; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }
    loginHandler(goodReq(ip), mockRes() as unknown as Response);

    for (let attempt = 0; attempt < 4; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }
    const result = mockRes();
    loginHandler(badReq(ip), result as unknown as Response);
    expect(result.status).toHaveBeenCalledWith(401);
  });

  test("a second lockout lasts twice as long as the first", () => {
    vi.useFakeTimers();
    const ip = "4.5.6.7";
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }
    vi.advanceTimersByTime(60_000);

    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }
    const result = mockRes();
    loginHandler(badReq(ip), result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(429);
    expect((result.json.mock.calls[0] as [{ retryAfter: number }])[0].retryAfter).toBe(120);
  });

  test("a correct password does not get through while the IP is locked", () => {
    const ip = "5.6.7.8";
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ip), mockRes() as unknown as Response);
    }

    const result = mockRes();
    loginHandler(goodReq(ip), result as unknown as Response);

    expect(result.status).toHaveBeenCalledWith(429);
    expect(result.json).not.toHaveBeenCalledWith({ token: expect.anything() });
  });

  test("different IPs are tracked independently", () => {
    const ipA = "10.0.0.1";
    const ipB = "10.0.0.2";
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(badReq(ipA), mockRes() as unknown as Response);
    }

    const result = mockRes();
    loginHandler(badReq(ipB), result as unknown as Response);
    expect(result.status).toHaveBeenCalledWith(401);
  });

  test("a request without an IP is tracked under a shared key", () => {
    const noIp = { body: { username: "wrong", password: "wrong" } } as unknown as Request;
    for (let attempt = 0; attempt < 5; attempt++) {
      loginHandler(noIp, mockRes() as unknown as Response);
    }

    const result = mockRes();
    loginHandler(noIp, result as unknown as Response);
    expect(result.status).toHaveBeenCalledWith(429);
  });
});

describe("clientIpHandler", () => {
  test("returns the IP Express resolved and the raw X-Forwarded-For header", () => {
    const result = mockRes();
    clientIpHandler(
      { ip: "203.0.113.7", headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.7" } } as unknown as Request,
      result as unknown as Response
    );

    expect(result.json).toHaveBeenCalledWith({ ip: "203.0.113.7", forwardedFor: "6.6.6.6, 203.0.113.7" });
  });

  test("returns nulls when neither is available", () => {
    const result = mockRes();
    clientIpHandler({ headers: {} } as unknown as Request, result as unknown as Response);

    expect(result.json).toHaveBeenCalledWith({ ip: null, forwardedFor: null });
  });
});

describe("logoutHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("revokes the session that made the request until its token would have expired", async () => {
    const expiresAt = new Date("2026-12-10T20:00:00Z");
    const end = vi.fn();
    const status = vi.fn().mockReturnValue({ end });
    const res = { locals: { session: { jti: "session-id", expiresAt } }, status } as unknown as Response;

    await logoutHandler({} as Request, res);

    expect(revokeSession).toHaveBeenCalledWith("session-id", expiresAt);
    expect(status).toHaveBeenCalledWith(204);
    expect(end).toHaveBeenCalled();
  });

  test("passes a database failure on instead of reporting success", async () => {
    vi.mocked(revokeSession).mockRejectedValueOnce(new Error("db down"));
    const status = vi.fn();
    const res = { locals: { session: { jti: "session-id", expiresAt: new Date() } }, status } as unknown as Response;

    await expect(logoutHandler({} as Request, res)).rejects.toThrow("db down");
    expect(status).not.toHaveBeenCalled();
  });
});
