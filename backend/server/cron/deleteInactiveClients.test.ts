import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../../prisma/client";
import { deleteInactiveClientsOlderThanOneYear, retentionCutoff } from "./deleteInactiveClients";

vi.mock("../../prisma/client", () => ({
  default: { $transaction: vi.fn() },
}));

const tx = {
  client: { findMany: vi.fn(), deleteMany: vi.fn() },
  auditEvent: { createMany: vi.fn() },
};

const mockPrisma = prisma as unknown as { $transaction: Mock };
const now = new Date("2026-12-05T12:00:00Z");
const expectedWhere = {
  status: "inactive",
  inactivated_at: { lte: new Date("2025-12-05T12:00:00Z") },
};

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
    mockPrisma.$transaction.mockImplementation((fn: (client: typeof tx) => unknown) => fn(tx));
  });

  it("finds clients inactive for over a year, deletes them in one statement and records each deletion", async () => {
    tx.client.findMany.mockResolvedValueOnce([{ id: "a" }, { id: "b" }]).mockResolvedValueOnce([]);
    tx.client.deleteMany.mockResolvedValue({ count: 2 });

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(tx.client.findMany).toHaveBeenNthCalledWith(1, { where: expectedWhere, select: { id: true } });
    expect(tx.client.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.client.deleteMany).toHaveBeenCalledWith({
      where: { ...expectedWhere, id: { in: ["a", "b"] } },
    });
    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "client_auto_deleted", client_id: "a", form_id: null, form_type: null },
        { event: "client_auto_deleted", client_id: "b", form_id: null, form_type: null },
      ],
    });
    expect(deleted).toBe(2);
  });

  it("only records clients that were actually deleted", async () => {
    tx.client.findMany.mockResolvedValueOnce([{ id: "a" }, { id: "b" }]).mockResolvedValueOnce([{ id: "b" }]);
    tx.client.deleteMany.mockResolvedValue({ count: 1 });

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_auto_deleted", client_id: "a", form_id: null, form_type: null }],
    });
    expect(deleted).toBe(1);
  });

  it("does not delete anything when no client is due", async () => {
    tx.client.findMany.mockResolvedValue([]);

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(tx.client.deleteMany).not.toHaveBeenCalled();
    expect(deleted).toBe(0);
  });

  it("logs a count, never client emails", async () => {
    tx.client.findMany.mockResolvedValueOnce([{ id: "a" }]).mockResolvedValueOnce([]);
    tx.client.deleteMany.mockResolvedValue({ count: 1 });

    await deleteInactiveClientsOlderThanOneYear(now);

    const logged = vi.mocked(console.log).mock.calls.flat().join(" ");
    expect(logged).toContain("Deleted 1 inactive client(s)");
    expect(logged).not.toMatch(/@/);
  });

  it("returns 0 and logs the error if the database fails", async () => {
    mockPrisma.$transaction.mockRejectedValue(new Error("DB error"));

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(deleted).toBe(0);
    expect(console.error).toHaveBeenCalledWith("[cleanup] Failed to delete inactive clients:", expect.any(Error));
  });
});
