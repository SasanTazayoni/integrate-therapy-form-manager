import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import { activateClient, deactivateClient } from "./clientStatus";

vi.mock("../prisma/client", () => ({
  default: {
    client: {
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const mockPrisma = prisma as unknown as {
  client: { update: Mock };
  $transaction: Mock;
};

const tx = {
  client: { update: vi.fn() },
  form: { updateMany: vi.fn() },
};

describe("deactivateClient", () => {
  const email = "test@example.com";

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)
    );
  });

  test("should return ok: true with client data when update succeeds", async () => {
    const mockClient = { id: "client-1", email, status: "inactive" };
    tx.client.update.mockResolvedValue(mockClient);
    tx.form.updateMany.mockResolvedValue({ count: 0 });

    const result = await deactivateClient(email);

    expect(tx.client.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email },
        data: expect.objectContaining({
          status: "inactive",
        }),
      })
    );
    expect(result).toEqual({ ok: true, data: mockClient });
  });

  test("should revoke the client's active form links in the same transaction", async () => {
    tx.client.update.mockResolvedValue({ id: "client-1", email, status: "inactive" });
    tx.form.updateMany.mockResolvedValue({ count: 2 });

    await deactivateClient(email);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.form.updateMany).toHaveBeenCalledWith({
      where: { clientId: "client-1", status: "pending" },
      data: { status: "revoked", revoked_at: expect.any(Date) },
    });

    const inactivatedAt = tx.client.update.mock.calls[0][0].data.inactivated_at;
    const revokedAt = tx.form.updateMany.mock.calls[0][0].data.revoked_at;
    expect(revokedAt).toBe(inactivatedAt);
  });

  test("should return ok: false when the client update fails", async () => {
    tx.client.update.mockRejectedValue(new Error("DB error"));

    const result = await deactivateClient(email);

    expect(tx.form.updateMany).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: false,
      data: { error: "Failed to deactivate client" },
    });
  });

  test("should return ok: false when revoking form links fails", async () => {
    tx.client.update.mockResolvedValue({ id: "client-1", email, status: "inactive" });
    tx.form.updateMany.mockRejectedValue(new Error("DB error"));

    const result = await deactivateClient(email);

    expect(result).toEqual({
      ok: false,
      data: { error: "Failed to deactivate client" },
    });
  });
});

describe("activateClient", () => {
  const email = "test@example.com";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("should return ok: true with client data when update succeeds", async () => {
    const mockClient = { email, status: "active" };
    mockPrisma.client.update.mockResolvedValue(mockClient);

    const result = await activateClient(email);

    expect(mockPrisma.client.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email },
        data: expect.objectContaining({
          status: "active",
        }),
      })
    );
    expect(result).toEqual({ ok: true, data: mockClient });
  });

  test("should return ok: false when update fails", async () => {
    mockPrisma.client.update.mockRejectedValue(new Error("DB error"));

    const result = await activateClient(email);

    expect(result).toEqual({
      ok: false,
      data: { error: "Failed to activate client" },
    });
  });
});
