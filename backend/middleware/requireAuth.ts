import { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { getEnvVar } from "../utils/requiredEnv";
import { isSessionRevoked } from "../utils/revokedSessions";

export type AuthSession = { jti: string; expiresAt: Date };

function verifySession(token: string): AuthSession | null {
  try {
    const payload = jwt.verify(token, getEnvVar("JWT_SECRET"), {
      algorithms: ["HS256"],
    }) as JwtPayload;
    if (typeof payload.jti !== "string" || typeof payload.exp !== "number") return null;
    return { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorised" });
    return;
  }

  const session = verifySession(authHeader.slice(7));
  if (!session) {
    res.status(401).json({ error: "Unauthorised" });
    return;
  }

  try {
    if (await isSessionRevoked(session.jti)) {
      res.status(401).json({ error: "Unauthorised" });
      return;
    }
  } catch (error) {
    next(error);
    return;
  }

  res.locals.session = session;
  next();
}
