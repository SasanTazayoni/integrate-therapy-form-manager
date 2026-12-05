import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import { deleteClientByEmail } from "./clientDeletion";

vi.mock("../prisma/client", () => ({
  default: { $transaction: vi.fn() },
}));

const tx = {
  client: { findUnique: vi.fn(), delete: vi.fn() },
  auditEvent: { createMany: vi.fn() },
};

const mockPrisma = prisma as unknown as { $transaction: Mock };

describe("deleteClientByEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockPrisma.$transaction.mockImplementation((fn: (client: typeof tx) => unknown) => fn(tx));
  });

  test("throws a generic error, without the email, if client is not found", async () => {
    tx.client.findUnique.mockResolvedValue(null);

    const error = await deleteClientByEmail("test@example.com").catch((e) => e);

    expect(error.message).toBe("Failed to delete client and forms");
    expect(String(error.cause)).not.toContain("test@example.com");
    expect(tx.auditEvent.createMany).not.toHaveBeenCalled();
  });

  test("deletes the client and records a client_deleted event in the same transaction", async () => {
    const mockClient = { id: "client-1", email: "test@example.com" };
    tx.client.findUnique.mockResolvedValue(mockClient);
    tx.client.delete.mockResolvedValue(mockClient);

    const result = await deleteClientByEmail("test@example.com");

    expect(tx.client.delete).toHaveBeenCalledWith({ where: { id: "client-1" } });
    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_deleted", client_id: "client-1", form_id: null, form_type: null }],
    });
    expect(result).toEqual(mockClient);
  });

  test("throws a generic error if delete fails", async () => {
    tx.client.findUnique.mockResolvedValue({ id: "client-1" });
    tx.client.delete.mockRejectedValue(new Error("DB failure"));

    await expect(deleteClientByEmail("test@example.com")).rejects.toThrow(
      "Failed to delete client and forms"
    );
    expect(tx.auditEvent.createMany).not.toHaveBeenCalled();
  });
});
