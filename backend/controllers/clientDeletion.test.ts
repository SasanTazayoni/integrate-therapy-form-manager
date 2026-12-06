import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import { deleteClientByEmail } from "./clientDeletion";

vi.mock("../prisma/client", () => ({
  default: { client: { findUnique: vi.fn(), delete: vi.fn() } },
}));

const mockPrisma = prisma as unknown as { client: { findUnique: Mock; delete: Mock } };

describe("deleteClientByEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test("throws a generic error, without the email, if client is not found", async () => {
    mockPrisma.client.findUnique.mockResolvedValue(null);

    const error = await deleteClientByEmail("test@example.com").catch((e) => e);

    expect(error.message).toBe("Failed to delete client and forms");
    expect(String(error.cause)).not.toContain("test@example.com");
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

  test("throws a generic error if delete fails", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({ id: "client-1" });
    mockPrisma.client.delete.mockRejectedValue(new Error("DB failure"));

    await expect(deleteClientByEmail("test@example.com")).rejects.toThrow(
      "Failed to delete client and forms"
    );
  });
});
