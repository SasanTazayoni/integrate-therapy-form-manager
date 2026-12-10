import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "./requireAuth";
import { isSessionRevoked } from "../utils/revokedSessions";

vi.mock("../utils/requiredEnv", () => ({
  getEnvVar: vi.fn(() => "test-secret"),
}));

vi.mock("jsonwebtoken", () => ({
  default: {
    verify: vi.fn(),
  },
}));

vi.mock("../utils/revokedSessions", () => ({
  isSessionRevoked: vi.fn(),
}));

import jwt from "jsonwebtoken";

const EXP = 1_800_000_000;

const mockRes = () => {
  const res = { locals: {} } as Response;
  (res as unknown as { status: Mock }).status = vi.fn().mockReturnValue(res);
  (res as unknown as { json: Mock }).json = vi.fn().mockReturnValue(res);
  return res;
};

const bearer = (token: string) =>
  ({ headers: { authorization: `Bearer ${token}` } }) as unknown as Request;

const statusOf = (res: Response) => (res as unknown as { status: Mock }).status;
const jsonOf = (res: Response) => (res as unknown as { json: Mock }).json;

describe("requireAuth", () => {
  let next: Mock;

  beforeEach(() => {
    vi.clearAllMocks();
    next = vi.fn();
    vi.mocked(isSessionRevoked).mockResolvedValue(false);
  });

  test("calls next() and records the session when a valid, unrevoked token is provided", async () => {
    vi.mocked(jwt.verify).mockReturnValueOnce({ jti: "session-id", exp: EXP } as never);
    const res = mockRes();

    await requireAuth(bearer("valid.token.here"), res, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledWith();
    expect(vi.mocked(jwt.verify)).toHaveBeenCalledWith(
      "valid.token.here",
      "test-secret",
      { algorithms: ["HS256"] }
    );
    expect(isSessionRevoked).toHaveBeenCalledWith("session-id");
    expect(res.locals.session).toEqual({ jti: "session-id", expiresAt: new Date(EXP * 1000) });
    expect(statusOf(res)).not.toHaveBeenCalled();
  });

  test("returns 401 when the token has been revoked by locking", async () => {
    vi.mocked(jwt.verify).mockReturnValueOnce({ jti: "session-id", exp: EXP } as never);
    vi.mocked(isSessionRevoked).mockResolvedValueOnce(true);
    const res = mockRes();

    await requireAuth(bearer("revoked.token"), res, next as unknown as NextFunction);

    expect(next).not.toHaveBeenCalled();
    expect(statusOf(res)).toHaveBeenCalledWith(401);
    expect(jsonOf(res)).toHaveBeenCalledWith({ error: "Unauthorised" });
  });

  test.each([
    ["has no ID", { exp: EXP }],
    ["has no expiry", { jti: "session-id" }],
    ["is a plain string payload", "authenticated"],
  ])("returns 401 without checking the database when the token %s", async (_, payload) => {
    vi.mocked(jwt.verify).mockReturnValueOnce(payload as never);
    const res = mockRes();

    await requireAuth(bearer("old.token"), res, next as unknown as NextFunction);

    expect(next).not.toHaveBeenCalled();
    expect(statusOf(res)).toHaveBeenCalledWith(401);
    expect(isSessionRevoked).not.toHaveBeenCalled();
  });

  test("passes a database failure to the error handler instead of letting the request through", async () => {
    vi.mocked(jwt.verify).mockReturnValueOnce({ jti: "session-id", exp: EXP } as never);
    const error = new Error("db down");
    vi.mocked(isSessionRevoked).mockRejectedValueOnce(error);
    const res = mockRes();

    await requireAuth(bearer("valid.token"), res, next as unknown as NextFunction);

    expect(next).toHaveBeenCalledWith(error);
    expect(next).toHaveBeenCalledTimes(1);
    expect(statusOf(res)).not.toHaveBeenCalled();
    expect(res.locals.session).toBeUndefined();
  });

  test("returns 401 when no Authorization header is present", async () => {
    const req = { headers: {} } as unknown as Request;
    const res = mockRes();

    await requireAuth(req, res, next as unknown as NextFunction);

    expect(next).not.toHaveBeenCalled();
    expect(statusOf(res)).toHaveBeenCalledWith(401);
    expect(jsonOf(res)).toHaveBeenCalledWith({ error: "Unauthorised" });
  });

  test("returns 401 when Authorization header does not start with Bearer", async () => {
    const req = {
      headers: { authorization: "Basic dXNlcjpwYXNz" },
    } as unknown as Request;
    const res = mockRes();

    await requireAuth(req, res, next as unknown as NextFunction);

    expect(next).not.toHaveBeenCalled();
    expect(statusOf(res)).toHaveBeenCalledWith(401);
  });

  test("returns 401 when jwt.verify throws (expired/invalid token)", async () => {
    vi.mocked(jwt.verify).mockImplementationOnce(() => {
      throw new Error("jwt expired");
    });
    const res = mockRes();

    await requireAuth(bearer("expired.token"), res, next as unknown as NextFunction);

    expect(next).not.toHaveBeenCalled();
    expect(statusOf(res)).toHaveBeenCalledWith(401);
    expect(jsonOf(res)).toHaveBeenCalledWith({ error: "Unauthorised" });
    expect(isSessionRevoked).not.toHaveBeenCalled();
  });
});
