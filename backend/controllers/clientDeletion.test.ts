import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import { Prisma } from "../generated/prisma/client";
import { deleteClientByEmail } from "./clientDeletion";
import { CLIENT_NOT_FOUND, NotFoundError } from "../utils/httpErrors";

vi.mock("../prisma/client", () => ({
  default: {
    client: { findUnique: vi.fn(), delete: vi.fn() },
    auditEvent: { createMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const mockPrisma = prisma as unknown as {
  client: { findUnique: Mock; delete: Mock };
  auditEvent: { createMany: Mock };
  $transaction: Mock;
};

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("Prisma error", { code, clientVersion: "7" });

describe("deleteClientByEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((work: (tx: typeof mockPrisma) => unknown) => work(mockPrisma));
  });

  test("throws a 404 'Client not found', without the email, if there is no such client", async () => {
    mockPrisma.client.findUnique.mockResolvedValue(null);

    const error = await deleteClientByEmail("test@example.com").catch((error) => error);

    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.status).toBe(404);
    expect(error.message).toBe(CLIENT_NOT_FOUND);
    expect(error.message).not.toContain("test@example.com");
    expect(mockPrisma.client.delete).not.toHaveBeenCalled();
  });

  test("deletes the client by id", async () => {
    const mockClient = { id: "client-1", email: "test@example.com" };
    mockPrisma.client.findUnique.mockResolvedValue(mockClient);
    mockPrisma.client.delete.mockResolvedValue(mockClient);

    const result = await deleteClientByEmail("test@example.com");

    expect(mockPrisma.client.delete).toHaveBeenCalledWith({ where: { id: "client-1" } });
    expect(result).toEqual(mockClient);
  });

  test("leaves a record of the deletion holding only the client's id, in the same transaction", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({ id: "client-1", email: "test@example.com", name: "Jane" });
    mockPrisma.client.delete.mockResolvedValue({ id: "client-1", email: "test@example.com", name: "Jane" });

    await deleteClientByEmail("test@example.com");

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_deleted", client_id: null, form_id: null, form_type: null, deleted_client_id: "client-1" }],
    });
  });

  test("throws a 404 if the client was deleted in the meantime", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({ id: "client-1" });
    mockPrisma.client.delete.mockRejectedValue(prismaError("P2025"));

    await expect(deleteClientByEmail("test@example.com")).rejects.toBeInstanceOf(NotFoundError);
  });

  test("passes any other database error on unchanged", async () => {
    const dbError = new Error("DB failure");
    mockPrisma.client.findUnique.mockResolvedValue({ id: "client-1" });
    mockPrisma.client.delete.mockRejectedValue(dbError);

    await expect(deleteClientByEmail("test@example.com")).rejects.toBe(dbError);
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
  });
});
