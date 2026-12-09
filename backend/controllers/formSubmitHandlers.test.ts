import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import type { Request, Response } from "express";
import prisma from "../prisma/client";
import { requireValidForm } from "./formControllerHelpers/formTokenHelpers";
import {
  submitBecksForm,
  submitBurnsForm,
  submitYSQForm,
  submitSMIForm,
} from "./formSubmitHandlers";
import { BAI_ITEM_IDS, BDI_ITEM_IDS, SMI_ITEM_IDS, YSQ_ITEM_IDS } from "../data/questionnaireItems";
import { InvalidTokenError } from "../utils/httpErrors";

vi.mock("../prisma/client", () => ({
  default: { $transaction: vi.fn() },
}));

vi.mock("./formControllerHelpers/formTokenHelpers", () => ({
  requireValidForm: vi.fn(),
}));

const tx = {
  form: { updateMany: vi.fn() },
  bdiResult: { create: vi.fn() },
  baiResult: { create: vi.fn() },
  ysqResult: { create: vi.fn() },
  smiResult: { create: vi.fn() },
  auditEvent: { createMany: vi.fn() },
};

const fill = (ids: string[], value: number) => Object.fromEntries(ids.map((id) => [id, value]));

const handlers = [
  { name: "BECKS", handler: submitBecksForm, model: "bdiResult", answers: fill(BDI_ITEM_IDS, 2), expected: { bdi_score: 42 } },
  { name: "BURNS", handler: submitBurnsForm, model: "baiResult", answers: fill(BAI_ITEM_IDS, 1), expected: { bai_score: 33 } },
  {
    name: "YSQ",
    handler: submitYSQForm,
    model: "ysqResult",
    answers: fill(Object.values(YSQ_ITEM_IDS).flat(), 4),
    expected: { ysq_ed_score: 36, ysq_ed_456: 36 },
  },
  {
    name: "SMI",
    handler: submitSMIForm,
    model: "smiResult",
    answers: fill(Object.values(SMI_ITEM_IDS).flat(), 5),
    expected: { smi_vc_score: 5, smi_ha_score: 5 },
  },
] as const;

const res = () =>
  ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() }) as unknown as Response & {
    status: Mock;
    json: Mock;
  };
const req = (body: unknown) => ({ body }) as unknown as Request;
const validForm = (form_type: string) => ({
  id: "form-1",
  client_id: "client-1",
  form_type,
  client: { status: "active" },
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.$transaction).mockImplementation(((callback: (client: typeof tx) => unknown) => callback(tx)) as never);
  tx.form.updateMany.mockResolvedValue({ count: 1 });
});

describe.each(handlers)("$name submission", ({ name, handler, model, answers, expected }) => {
  test("scores the answers and saves the result with the form in one transaction", async () => {
    vi.mocked(requireValidForm).mockResolvedValue(validForm(name) as never);
    const response = res();
    await handler(req({ token: "tok", answers }), response);

    expect(tx.form.updateMany).toHaveBeenCalledWith({
      where: {
        id: "form-1",
        status: "pending",
        token_expires_at: { gte: expect.any(Date) },
        client: { status: "active" },
      },
      data: { status: "submitted", submitted_at: expect.any(Date) },
    });
    expect(tx[model].create).toHaveBeenCalledWith({
      data: expect.objectContaining({ form_id: "form-1", ...expected }),
    });
    expect(tx.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "form_submitted", client_id: "client-1", form_id: "form-1", form_type: name }],
    });
    expect(response.json).toHaveBeenCalledWith({ message: "Form submitted" });
  });

  test("rejects a link for a different questionnaire", async () => {
    vi.mocked(requireValidForm).mockResolvedValue(
      validForm(name === "YSQ" ? "SMI" : "YSQ") as never
    );
    const response = res();
    await handler(req({ token: "tok", answers }), response);

    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith({ error: "Token is invalid or expired", code: "INVALID_TOKEN" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("rejects incomplete answers without saving anything", async () => {
    vi.mocked(requireValidForm).mockResolvedValue(validForm(name) as never);
    const [firstId] = Object.keys(answers);
    const incomplete = { ...answers };
    delete incomplete[firstId as keyof typeof incomplete];
    const response = res();
    await handler(req({ token: "tok", answers: incomplete }), response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ code: "INVALID_ANSWERS" }));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe("shared submission behaviour", () => {
  test.each([
    ["no token", { answers: {} }],
    ["no answers", { token: "tok" }],
    ["a non-string token", { token: 123, answers: {} }],
    ["no body", undefined],
  ])("returns 400 for %s", async (_label, body) => {
    const response = res();
    await submitBecksForm(req(body), response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({ error: "Missing required fields", code: "MISSING_FIELDS" });
  });

  test("returns 403 for an invalid, expired or used link", async () => {
    vi.mocked(requireValidForm).mockRejectedValue(new InvalidTokenError());
    const response = res();
    await submitBecksForm(req({ token: "tok", answers: fill(BDI_ITEM_IDS, 0) }), response);
    expect(response.status).toHaveBeenCalledWith(403);
  });

  test("returns 403 and saves no result if the form closed between checking and saving", async () => {
    vi.mocked(requireValidForm).mockResolvedValue(validForm("BECKS") as never);
    tx.form.updateMany.mockResolvedValue({ count: 0 });
    const response = res();
    await submitBecksForm(req({ token: "tok", answers: fill(BDI_ITEM_IDS, 0) }), response);

    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith({ error: "Token is invalid or expired", code: "INVALID_TOKEN" });
    expect(tx.bdiResult.create).not.toHaveBeenCalled();
    expect(tx.auditEvent.createMany).not.toHaveBeenCalled();
  });

  test("returns 500 if saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(requireValidForm).mockResolvedValue(validForm("BECKS") as never);
    tx.bdiResult.create.mockRejectedValueOnce(new Error("DB error"));
    const response = res();
    await submitBecksForm(req({ token: "tok", answers: fill(BDI_ITEM_IDS, 0) }), response);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: "Failed to submit form", code: "SUBMIT_ERROR" });
  });
});
