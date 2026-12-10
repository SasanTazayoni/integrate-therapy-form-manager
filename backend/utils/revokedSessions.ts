import prisma from "../prisma/client";

export async function isSessionRevoked(jti: string): Promise<boolean> {
  const row = await prisma.revokedSession.findUnique({ where: { jti }, select: { jti: true } });
  return row !== null;
}

export async function revokeSession(jti: string, expiresAt: Date): Promise<void> {
  await prisma.revokedSession.upsert({
    where: { jti },
    create: { jti, expires_at: expiresAt },
    update: {},
  });
}

export async function deleteExpiredRevokedSessions(now = new Date()): Promise<number> {
  const { count } = await prisma.revokedSession.deleteMany({
    where: { expires_at: { lte: now } },
  });
  return count;
}
