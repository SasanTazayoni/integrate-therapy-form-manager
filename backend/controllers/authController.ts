import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { randomUUID, timingSafeEqual } from "crypto";
import { getEnvVar } from "../utils/requiredEnv";
import { createLoginRateLimiter } from "../utils/loginRateLimiter";
import { revokeSession } from "../utils/revokedSessions";
import type { AuthSession } from "../middleware/requireAuth";

const rateLimiter = createLoginRateLimiter();

function safeCompare(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

export const _resetRateLimitForTesting = () => rateLimiter.clear();

export const loginHandler = (req: Request, res: Response) => {
  const ip = req.ip ?? "unknown";

  const retryAfterMs = rateLimiter.retryAfterMs(ip);
  if (retryAfterMs > 0) {
    return res.status(429).json({
      error: "Too many incorrect attempts",
      retryAfter: Math.ceil(retryAfterMs / 1000),
    });
  }

  const { username, password } = req.body;

  if (typeof username !== "string" || typeof password !== "string") {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const expectedUsername = getEnvVar("THERAPIST_USERNAME");
  const expectedPassword = getEnvVar("THERAPIST_PASSWORD");

  if (safeCompare(username, expectedUsername) && safeCompare(password, expectedPassword)) {
    rateLimiter.recordSuccess(ip);
    const token = jwt.sign(
      { authenticated: true },
      getEnvVar("JWT_SECRET"),
      { expiresIn: "8h", jwtid: randomUUID() }
    );
    return res.json({ token });
  }

  rateLimiter.recordFailure(ip);
  return res.status(401).json({ error: "Invalid credentials" });
};

export const logoutHandler = async (_req: Request, res: Response) => {
  const { jti, expiresAt } = res.locals.session as AuthSession;
  await revokeSession(jti, expiresAt);
  res.status(204).end();
};

export const clientIpHandler = (req: Request, res: Response) => {
  res.json({ ip: req.ip ?? null, forwardedFor: req.headers["x-forwarded-for"] ?? null });
};
