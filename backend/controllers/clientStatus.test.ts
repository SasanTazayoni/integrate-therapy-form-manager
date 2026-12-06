import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import { activateClient, deactivateClient } from "./clientStatus";

vi.mock("../prisma/client", () => ({
  default: { $transaction: vi.fn() },
}));

const mockPrisma = prisma as unknown as { $transaction: Mock };

const tx = {
  client: { update: vi.fn() },
  form: { updateManyAndReturn: vi.fn() },
  auditEvent: { createMany: vi.fn() },
};

const email = "test@example.com";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mockPrisma.$transaction.mockImplementation((fn: (client: typeof tx) => unknown) => fn(tx));
});

describe("deactivateClient", () => {
  test("marks the client inactive and returns it", async () => {
    const mockClient = { id: "client-1", email, status: "inactive" };
    tx.client.update.mockResolvedValue(mockClient);
    tx.form.updateManyAndReturn.mockResolvedValue([]);

    const result = await deactivateClient(email);

    expect(tx.client.update).toHaveBeenCalledWith({
      where: { email },
      data: { status: "inactive", inactivated_at: expect.any(Date) },
    });
    expect(result).toEqual({ ok: true, data: mockClient });
  });

  test("revokes pending links at the same moment, in the same transaction", async () => {
    tx.client.update.mockResolvedValue({ id: "client-1", email, status: "inactive" });
    tx.form.updateManyAndReturn.mockResolvedValue([]);

    await deactivateClient(email);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.form.updateManyAndReturn).toHaveBeenCalledWith({
      where: { client_id: "client-1", status: "pending" },
      data: { status: "revoked", revoked_at: expect.any(Date) },
      select: { id: true, form_type: true },
    });
    const inactivatedAt = tx.client.update.mock.calls[0]![0].data.inactivated_at;
    const revokedAt = tx.form.updateManyAndReturn.mock.calls[0]![0].data.revoked_at;
    expect(revokedAt).toBe(inactivatedAt);
  });

  test("records client_deactivated plus one form_revoked_on_deactivation per revoked link", async () => {
    tx.client.update.mockResolvedValue({ id: "client-1", email, status: "inactive" });
    tx.form.updateManyAndReturn.mockResolvedValue([
      { id: "form-1", form_type: "YSQ" },
      { id: "form-2", form_type: "SMI" },
    ]);

    await deactivateClient(email);

    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "client_deactivated", client_id: "client-1", form_id: null, form_type: null },
        { event: "form_revoked_on_deactivation", client_id: "client-1", form_id: "form-1", form_type: "YSQ" },
        { event: "form_revoked_on_deactivation", client_id: "client-1", form_id: "form-2", form_type: "SMI" },
      ],
    });
  });

  test("returns ok: false and records nothing when the client update fails", async () => {
    tx.client.update.mockRejectedValue(new Error("DB error"));

    const result = await deactivateClient(email);

    expect(tx.form.updateManyAndReturn).not.toHaveBeenCalled();
    expect(tx.auditEvent.createMany).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, data: { error: "Failed to deactivate client" } });
  });

  test("returns ok: false when revoking links fails", async () => {
    tx.client.update.mockResolvedValue({ id: "client-1", email, status: "inactive" });
    tx.form.updateManyAndReturn.mockRejectedValue(new Error("DB error"));

    const result = await deactivateClient(email);

    expect(result).toEqual({ ok: false, data: { error: "Failed to deactivate client" } });
  });
});

describe("email normalisation", () => {
  test.each([
    ["deactivateClient", deactivateClient],
    ["activateClient", activateClient],
  ])("%s finds the client by its normalised email, whatever the caller passes", async (_name, action) => {
    tx.client.update.mockResolvedValue({ id: "client-1", email });
    tx.form.updateManyAndReturn.mockResolvedValue([]);

    await action("  Test@Example.COM ");

    expect(tx.client.update).toHaveBeenCalledWith(expect.objectContaining({ where: { email } }));
  });
});

describe("activateClient", () => {
  test("marks the client active and records client_activated in the same transaction", async () => {
    const mockClient = { id: "client-1", email, status: "active" };
    tx.client.update.mockResolvedValue(mockClient);

    const result = await activateClient(email);

    expect(tx.client.update).toHaveBeenCalledWith({
      where: { email },
      data: { status: "active", inactivated_at: null },
    });
    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_activated", client_id: "client-1", form_id: null, form_type: null }],
    });
    expect(result).toEqual({ ok: true, data: mockClient });
  });

  test("returns ok: false when update fails", async () => {
    tx.client.update.mockRejectedValue(new Error("DB error"));

    const result = await activateClient(email);

    expect(tx.auditEvent.createMany).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, data: { error: "Failed to activate client" } });
  });
});
