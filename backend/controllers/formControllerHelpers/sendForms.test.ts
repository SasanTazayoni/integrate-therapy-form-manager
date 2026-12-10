import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { Prisma } from "../../generated/prisma/client";
import type { Response } from "express";
import prisma from "../../prisma/client";
import { hashToken, TOKEN_TTL_DAYS } from "../../utils/tokens";
import {
  createAndSendForms,
  EMAIL_NOT_DELIVERED,
  EMAIL_NOT_DELIVERED_FORM_LEFT_OPEN,
  sendFormsErrorResponse,
} from "./sendForms";
import type { FormLink } from "../../utils/formEmails";
import { EmailDeliveryError } from "../../utils/httpErrors";

vi.mock("../../prisma/client", () => ({
  default: {
    $transaction: vi.fn(),
    form: { deleteMany: vi.fn() },
    auditEvent: { createMany: vi.fn() },
  },
}));

const tx = {
  form: { updateMany: vi.fn(), create: vi.fn() },
};

const mockPrisma = prisma as unknown as {
  $transaction: Mock;
  form: { deleteMany: Mock };
  auditEvent: { createMany: Mock };
};

describe("createAndSendForms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((callback: (client: typeof tx) => Promise<unknown>) => callback(tx));
    tx.form.updateMany.mockResolvedValue({ count: 0 });
    tx.form.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: `form-${data.form_type}`, ...data })
    );
  });

  test("expires stale pending forms for the requested types inside the transaction", async () => {
    await createAndSendForms("client-1", ["YSQ", "SMI"], vi.fn());

    expect(tx.form.updateMany).toHaveBeenCalledWith({
      where: {
        client_id: "client-1",
        form_type: { in: ["YSQ", "SMI"] },
        status: "pending",
        token_expires_at: { lt: expect.any(Date) },
      },
      data: { status: "expired" },
    });
  });

  test("stores only the hash of each token and emails the raw tokens", async () => {
    const sendEmail = vi.fn<(links: FormLink[]) => Promise<void>>().mockResolvedValue();
    await createAndSendForms("client-1", ["YSQ", "BECKS"], sendEmail);

    const links = sendEmail.mock.calls[0]![0];
    expect(links.map((link) => link.formType)).toEqual(["YSQ", "BECKS"]);

    const stored = tx.form.create.mock.calls.map(([args]) => args.data);
    stored.forEach((data, index) => {
      expect(data).not.toHaveProperty("token");
      expect(data.token_hash).toBe(hashToken(links[index]!.token));
      expect(data.token_hash).not.toBe(links[index]!.token);
    });
  });

  test("gives every form the same sent time and a 14-day expiry", async () => {
    await createAndSendForms("client-1", ["YSQ", "SMI"], vi.fn());

    const [first, second] = tx.form.create.mock.calls.map(([args]) => args.data);
    expect(first.token_sent_at).toBe(second.token_sent_at);
    expect(first.token_expires_at.getTime() - first.token_sent_at.getTime()).toBe(
      TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );
  });

  test("returns the created forms when the email is sent", async () => {
    const forms = await createAndSendForms("client-1", ["YSQ"], vi.fn());
    expect(forms.map((form) => form.id)).toEqual(["form-YSQ"]);
    expect(mockPrisma.form.deleteMany).not.toHaveBeenCalled();
  });

  test("records form_sent for each form only after the email is sent", async () => {
    const sendEmail = vi.fn(async () => {
      expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
    });
    await createAndSendForms("client-1", ["YSQ", "SMI"], sendEmail);

    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "form_sent", client_id: "client-1", form_id: "form-YSQ"},
        { event: "form_sent", client_id: "client-1", form_id: "form-SMI"},
      ],
    });
  });

  test("a failure to record form_sent does not undo a send that happened", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockPrisma.auditEvent.createMany.mockRejectedValueOnce(new Error("DB error"));

    const forms = await createAndSendForms("client-1", ["YSQ"], vi.fn());

    expect(forms).toHaveLength(1);
    expect(mockPrisma.form.deleteMany).not.toHaveBeenCalled();
  });

  test("deletes the created forms, records nothing, and rethrows if the email fails", async () => {
    const emailError = new EmailDeliveryError();
    await expect(
      createAndSendForms("client-1", ["YSQ", "SMI"], vi.fn().mockRejectedValue(emailError))
    ).rejects.toBe(emailError);

    expect(mockPrisma.form.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["form-YSQ", "form-SMI"] } },
    });
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
  });

  test("if removing the unsent forms also fails, still reports the email failure and says the forms were left open", async () => {
    const emailError = new EmailDeliveryError();
    mockPrisma.form.deleteMany.mockRejectedValueOnce(new Error("database unreachable"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      createAndSendForms("client-1", ["YSQ"], vi.fn().mockRejectedValue(emailError))
    ).rejects.toBe(emailError);

    expect(emailError.formsLeftPending).toBe(true);
    expect(logged).toHaveBeenCalledWith(
      "Failed to remove forms after a failed email; they are left pending:",
      expect.any(Error)
    );
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  test("passes on a non-email error unchanged even if removing the forms fails", async () => {
    const otherError = new Error("template broke");
    mockPrisma.form.deleteMany.mockRejectedValueOnce(new Error("database unreachable"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      createAndSendForms("client-1", ["YSQ"], vi.fn().mockRejectedValue(otherError))
    ).rejects.toBe(otherError);
    logged.mockRestore();
  });

  test("sends no email if creating the forms fails", async () => {
    tx.form.create.mockRejectedValue(new Error("DB error"));
    const sendEmail = vi.fn();

    await expect(createAndSendForms("client-1", ["YSQ"], sendEmail)).rejects.toThrow("DB error");
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("sendFormsErrorResponse", () => {
  const res = () =>
    ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as Response & {
      status: Mock;
      json: Mock;
    };

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test.each([
    ["email failure", new EmailDeliveryError(), 502],
    ["a plain error that happens to say \"Email delivery failed\"", new Error("Email delivery failed"), 500],
    [
      "duplicate pending form",
      new Prisma.PrismaClientKnownRequestError("Unique", { code: "P2002", clientVersion: "6" }),
      409,
    ],
    [
      "other database error",
      new Prisma.PrismaClientKnownRequestError("Down", { code: "P1001", clientVersion: "6" }),
      503,
    ],
    ["database unreachable", new Prisma.PrismaClientInitializationError("Down", "6"), 503],
    ["anything else", new Error("boom"), 500],
  ])("maps %s to %i", (_label, error, status) => {
    const response = res();
    sendFormsErrorResponse(error, response, "test");
    expect(response.status).toHaveBeenCalledWith(status);
  });

  test("tells the therapist to revoke the form when the unsent form could not be removed", () => {
    const delivered = res();
    sendFormsErrorResponse(new EmailDeliveryError(), delivered, "test");
    expect(delivered.json).toHaveBeenCalledWith({ error: EMAIL_NOT_DELIVERED });

    const leftOpen = new EmailDeliveryError();
    leftOpen.formsLeftPending = true;
    const stuck = res();
    sendFormsErrorResponse(leftOpen, stuck, "test");
    expect(stuck.status).toHaveBeenCalledWith(502);
    expect(stuck.json).toHaveBeenCalledWith({ error: EMAIL_NOT_DELIVERED_FORM_LEFT_OPEN });
  });
});
