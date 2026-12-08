import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import prisma from "../prisma/client";
import {
  findClientByEmail,
  getClientDashboardData,
  createNewClient,
} from "./clientsRepository";

vi.mock("../prisma/client");

const mockPrisma = prisma as unknown as {
  $transaction: Mock;
  client: {
    findUnique: Mock;
    create: Mock;
  };
  form: {
    findFirst: Mock;
  };
  bdiResult: { findFirst: Mock };
  baiResult: { findFirst: Mock };
  ysqResult: { findFirst: Mock };
  smiResult: { findFirst: Mock };
  auditEvent: { createMany: Mock };
};

describe("clientsRepository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("findClientByEmail calls prisma.client.findUnique with correct args", async () => {
    const mockClient = { id: "1", email: "test@example.com" };
    mockPrisma.client.findUnique = vi.fn().mockResolvedValue(mockClient);

    const result = await findClientByEmail("test@example.com");

    expect(mockPrisma.client.findUnique).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
    });
    expect(result).toEqual(mockClient);
  });

  test("findClientByEmail normalises the email itself, whatever the caller passes", async () => {
    mockPrisma.client.findUnique = vi.fn().mockResolvedValue(null);

    const result = await findClientByEmail("  Test@Example.COM ");

    expect(mockPrisma.client.findUnique).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
    });
    expect(result).toBeNull();
  });

  describe("getClientDashboardData", () => {
    const statusFields = {
      status: true,
      submitted_at: true,
      token_sent_at: true,
      token_expires_at: true,
      revoked_at: true,
    };
    const newestSubmission = { form: { submitted_at: "desc" } };
    const submittedAt = { form: { select: { submitted_at: true } } };

    const mockQueries = (latestForm: (type: string) => unknown, results: Record<string, unknown> = {}) => {
      mockPrisma.form.findFirst = vi.fn(({ where }: { where: { form_type: string } }) =>
        Promise.resolve(latestForm(where.form_type))
      );
      for (const model of ["bdiResult", "baiResult", "ysqResult", "smiResult"] as const) {
        mockPrisma[model] = { findFirst: vi.fn().mockResolvedValue(results[model] ?? null) };
      }
    };

    test("asks only for the status columns of the newest form of each type", async () => {
      mockQueries(() => null);

      await getClientDashboardData("123");

      expect(mockPrisma.form.findFirst).toHaveBeenCalledTimes(4);
      for (const form_type of ["YSQ", "SMI", "BECKS", "BURNS"]) {
        expect(mockPrisma.form.findFirst).toHaveBeenCalledWith({
          where: { client_id: "123", form_type },
          orderBy: { token_sent_at: "desc" },
          select: statusFields,
        });
      }
    });

    test("asks only for the newest result of each questionnaire, with its submission date", async () => {
      mockQueries(() => null);

      await getClientDashboardData("123");

      const ofClient = { form: { client_id: "123" } };
      expect(mockPrisma.bdiResult.findFirst).toHaveBeenCalledWith({
        where: ofClient,
        orderBy: newestSubmission,
        select: { bdi_score: true, ...submittedAt },
      });
      expect(mockPrisma.baiResult.findFirst).toHaveBeenCalledWith({
        where: ofClient,
        orderBy: newestSubmission,
        select: { bai_score: true, ...submittedAt },
      });
      for (const model of ["ysqResult", "smiResult"] as const) {
        expect(mockPrisma[model].findFirst).toHaveBeenCalledWith({
          where: ofClient,
          orderBy: newestSubmission,
          omit: { form_id: true, form_type: true },
          include: submittedAt,
        });
      }
    });

    test("returns the latest form per type and the latest result per questionnaire", async () => {
      const ysqForm = { status: "pending" };
      const bdi = { bdi_score: 12, form: { submitted_at: new Date("2026-01-01") } };
      mockQueries((type) => (type === "YSQ" ? ysqForm : null), { bdiResult: bdi });

      const result = await getClientDashboardData("123");

      expect(result).toEqual({
        latestForms: { YSQ: ysqForm, SMI: null, BECKS: null, BURNS: null },
        latestResults: { bdi, bai: null, ysq: null, smi: null },
      });
    });
  });

  const useTransaction = () => {
    mockPrisma.$transaction = vi.fn((callback: (client: typeof mockPrisma) => unknown) => callback(mockPrisma));
    mockPrisma.auditEvent = { createMany: vi.fn() };
  };

  test("createNewClient creates the client and records client_created in one transaction", async () => {
    useTransaction();
    const clientData = { email: "new@example.com", name: "Alice" };
    const mockClient = { id: "1", ...clientData };
    mockPrisma.client.create = vi.fn().mockResolvedValue(mockClient);

    const result = await createNewClient(clientData);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.client.create).toHaveBeenCalledWith({ data: clientData });
    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_created", client_id: "1", form_id: null, form_type: null }],
    });
    expect(result).toEqual(mockClient);
  });

  test("findClientByEmail returns null when client does not exist", async () => {
    mockPrisma.client.findUnique = vi.fn().mockResolvedValue(null);

    const result = await findClientByEmail("notfound@example.com");

    expect(result).toBeNull();
  });

  test("findClientByEmail throws if prisma throws", async () => {
    mockPrisma.client.findUnique = vi.fn().mockRejectedValue(new Error("DB error"));

    await expect(findClientByEmail("test@example.com")).rejects.toThrow("DB error");
  });

  test("getClientDashboardData throws if prisma throws", async () => {
    mockPrisma.form.findFirst = vi.fn().mockRejectedValue(new Error("DB error"));
    for (const model of ["bdiResult", "baiResult", "ysqResult", "smiResult"] as const) {
      mockPrisma[model] = { findFirst: vi.fn().mockResolvedValue(null) };
    }

    await expect(getClientDashboardData("123")).rejects.toThrow("DB error");
  });

  test("createNewClient throws if prisma throws", async () => {
    useTransaction();
    mockPrisma.client.create = vi.fn().mockRejectedValue(new Error("DB error"));

    await expect(
      createNewClient({ email: "new@example.com" })
    ).rejects.toThrow("DB error");
  });
});
