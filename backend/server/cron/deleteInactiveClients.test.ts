import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../../prisma/client";
import { deleteInactiveClientsOlderThanOneYear, retentionCutoff } from "./deleteInactiveClients";

vi.mock("../../prisma/client", () => ({
  default: {
    client: { findMany: vi.fn(), deleteMany: vi.fn() },
    auditEvent: { createMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const mockPrisma = prisma as unknown as {
  client: { findMany: Mock; deleteMany: Mock };
  auditEvent: { createMany: Mock };
  $transaction: Mock;
};
const now = new Date("2026-12-05T12:00:00Z");
const dueForDeletion = { status: "inactive", inactivated_at: { lte: new Date("2025-12-05T12:00:00Z") } };

const clientsDue = (...ids: string[]) => {
  mockPrisma.client.findMany.mockResolvedValue(ids.map((id) => ({ id })));
  mockPrisma.client.deleteMany.mockResolvedValue({ count: ids.length });
};

describe("retentionCutoff", () => {
  it("is exactly one year before now", () => {
    expect(retentionCutoff(now)).toEqual(new Date("2025-12-05T12:00:00Z"));
  });
});

describe("deleteInactiveClientsOlderThanOneYear", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((work: (tx: typeof mockPrisma) => unknown) => work(mockPrisma));
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  it("deletes only the clients inactive for over a year and returns the count", async () => {
    clientsDue("c1", "c2");

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(mockPrisma.client.findMany).toHaveBeenCalledWith({ where: dueForDeletion, select: { id: true } });
    expect(mockPrisma.client.deleteMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.client.deleteMany).toHaveBeenCalledWith({
      where: { ...dueForDeletion, id: { in: ["c1", "c2"] } },
    });
    expect(deleted).toBe(2);
  });

  it("leaves one record per deleted client holding only its id, in the same transaction", async () => {
    clientsDue("c1", "c2");

    await deleteInactiveClientsOlderThanOneYear(now);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "client_deleted_after_retention", client_id: null, form_id: null, form_type: null, deleted_client_id: "c1" },
        { event: "client_deleted_after_retention", client_id: null, form_id: null, form_type: null, deleted_client_id: "c2" },
      ],
    });
  });

  it("deletes and records nothing when no client is due", async () => {
    clientsDue();

    const deleted = await deleteInactiveClientsOlderThanOneYear(now);

    expect(deleted).toBe(0);
    expect(mockPrisma.client.deleteMany).not.toHaveBeenCalled();
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
  });

  it("rolls back rather than record a client that was not deleted, e.g. one reactivated meanwhile", async () => {
    clientsDue("c1", "c2");
    mockPrisma.client.deleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteInactiveClientsOlderThanOneYear(now)).rejects.toThrow("retried next run");
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
  });

  it("logs a count, never client emails", async () => {
    clientsDue("c1");

    await deleteInactiveClientsOlderThanOneYear(now);

    const logged = vi.mocked(console.log).mock.calls.flat().join(" ");
    expect(logged).toContain("Deleted 1 inactive client(s)");
    expect(logged).not.toMatch(/@/);
  });

  it("passes a database failure on to the caller instead of reporting 0 deletions", async () => {
    const error = new Error("DB error");
    mockPrisma.client.findMany.mockRejectedValue(error);

    await expect(deleteInactiveClientsOlderThanOneYear(now)).rejects.toBe(error);
  });
});
