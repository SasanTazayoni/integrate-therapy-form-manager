import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import {
  deleteExpiredRevokedSessions,
  isSessionRevoked,
  revokeSession,
} from "./revokedSessions";

vi.mock("../prisma/client", () => ({
  default: {
    revokedSession: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  },
}));

const mockRevokedSession = (
  prisma as unknown as {
    revokedSession: { findUnique: Mock; upsert: Mock; deleteMany: Mock };
  }
).revokedSession;

describe("revokedSessions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("a session is revoked when its ID is in the table", async () => {
    mockRevokedSession.findUnique.mockResolvedValueOnce({ jti: "session-id" });

    await expect(isSessionRevoked("session-id")).resolves.toBe(true);
    expect(mockRevokedSession.findUnique).toHaveBeenCalledWith({
      where: { jti: "session-id" },
      select: { jti: true },
    });
  });

  test("a session is not revoked when its ID is not in the table", async () => {
    mockRevokedSession.findUnique.mockResolvedValueOnce(null);

    await expect(isSessionRevoked("session-id")).resolves.toBe(false);
  });

  test("revoking stores the ID with its expiry, and revoking twice is harmless", async () => {
    const expiresAt = new Date("2026-12-10T20:00:00Z");

    await revokeSession("session-id", expiresAt);

    expect(mockRevokedSession.upsert).toHaveBeenCalledWith({
      where: { jti: "session-id" },
      create: { jti: "session-id", expires_at: expiresAt },
      update: {},
    });
  });

  test("cleanup deletes only rows whose token has already expired", async () => {
    const now = new Date("2026-12-10T12:00:00Z");
    mockRevokedSession.deleteMany.mockResolvedValueOnce({ count: 3 });

    await expect(deleteExpiredRevokedSessions(now)).resolves.toBe(3);
    expect(mockRevokedSession.deleteMany).toHaveBeenCalledWith({
      where: { expires_at: { lte: now } },
    });
  });
});
