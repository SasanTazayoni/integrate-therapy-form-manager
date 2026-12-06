import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../../prisma/client";
import { deleteInactiveClientsOlderThanOneYear, retentionCutoff } from "./deleteInactiveClients";

vi.mock("../../prisma/client", () => ({
  default: { client: { deleteMany: vi.fn() } },
}));

const mockPrisma = prisma as unknown as { client: { deleteMany: Mock } };
const now = new Date("2026-12-05T12:00:00Z");

describe("retentionCutoff", () => {
  it("is exactly one year before now", () => {
    expect(retentionCutoff(now)).toEqual(new Date("2025-12-05T12:00:00Z"));
  });
});

describe("deleteInactiveClientsOlderThanOneYear", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("deletes clients inactive for over a year in one statement and returns the count", async () => {
    mockPrisma.client.deleteMany.mockResolvedValue({ count: 2 });

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(mockPrisma.client.deleteMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.client.deleteMany).toHaveBeenCalledWith({
      where: { status: "inactive", inactivated_at: { lte: new Date("2025-12-05T12:00:00Z") } },
    });
    expect(deleted).toBe(2);
  });

  it("logs a count, never client emails", async () => {
    mockPrisma.client.deleteMany.mockResolvedValue({ count: 1 });

    await deleteInactiveClientsOlderThanOneYear(now);

    const logged = vi.mocked(console.log).mock.calls.flat().join(" ");
    expect(logged).toContain("Deleted 1 inactive client(s)");
    expect(logged).not.toMatch(/@/);
  });

  it("returns 0 and logs the error if the database fails", async () => {
    mockPrisma.client.deleteMany.mockRejectedValue(new Error("DB error"));

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(deleted).toBe(0);
    expect(console.error).toHaveBeenCalledWith("[cleanup] Failed to delete inactive clients:", expect.any(Error));
  });
});
