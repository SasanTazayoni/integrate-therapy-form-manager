import { CLIENT_NOT_FOUND, EmailDeliveryError } from "../utils/httpErrors";
import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { Prisma, type Client, type Form } from "../generated/prisma/client";
import prisma from "../prisma/client";
import { sendFormLink } from "../utils/sendFormLink";
import { findClientByEmail } from "./clientsRepository";
import { getValidFormByToken, validateTokenOrFail } from "../controllers/formControllerHelpers/formTokenHelpers";
import {
  sendForm,
  sendMultipleForms,
  validateToken,
  revokeFormToken,
  updateClientInfo,
  getAllSubmittedSMIForms,
} from "../controllers/formController";
import { FORM_TYPES, type FormType } from "../data/formTypes";
import { sendMultipleFormLinks } from "../utils/sendMultipleFormLinks";
import { createAndSendForms, type FormLink } from "../controllers/formControllerHelpers/sendForms";

type SendFormReq = Parameters<typeof sendForm>[0];
type SendFormRes = Parameters<typeof sendForm>[1];
type ValidateTokenReq = Parameters<typeof validateToken>[0];
type ValidateTokenRes = Parameters<typeof validateToken>[1];
type RevokeTokenReq = Parameters<typeof revokeFormToken>[0];
type RevokeTokenRes = Parameters<typeof revokeFormToken>[1];
type UpdateClientInfoReq = Parameters<typeof updateClientInfo>[0];
type UpdateClientInfoRes = Parameters<typeof updateClientInfo>[1];
type SendMultipleFormsReq = Parameters<typeof sendMultipleForms>[0];
type SendMultipleFormsRes = Parameters<typeof sendMultipleForms>[1];
type GetAllSMIFormsReq = Parameters<typeof getAllSubmittedSMIForms>[0];
type GetAllSMIFormsRes = Parameters<typeof getAllSubmittedSMIForms>[1];
type ValidForm = Awaited<ReturnType<typeof getValidFormByToken>>;

vi.mock("../prisma/client", () => ({
  default: {
    $transaction: vi.fn(),
    form: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      updateManyAndReturn: vi.fn(),
      deleteMany: vi.fn(),
    },
    client: {
      update: vi.fn(),
      findUnique: vi.fn(),
    },
    auditEvent: { createMany: vi.fn() },
  },
}));

vi.mock("../controllers/formControllerHelpers/sendForms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../controllers/formControllerHelpers/sendForms")>();
  return { ...actual, createAndSendForms: vi.fn() };
});

vi.mock("../utils/formHelpers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils/formHelpers")>();
  return { ...actual };
});

vi.mock("../utils/sendFormLink", () => ({
  sendFormLink: vi.fn(),
}));

vi.mock("./clientsRepository", () => ({
  findClientByEmail: vi.fn(),
}));

vi.mock("../controllers/formControllerHelpers/formTokenHelpers", () => ({
  getValidFormByToken: vi.fn(),
  validateTokenOrFail: vi.fn(),
}));

vi.mock("../utils/sendMultipleFormLinks", () => ({
  sendMultipleFormLinks: vi.fn(),
}));

const mockPrisma = prisma as unknown as {
  $transaction: Mock;
  form: {
    create: Mock;
    findMany: Mock;
    findFirst: Mock;
    findUnique: Mock;
    updateMany: Mock;
    updateManyAndReturn: Mock;
    deleteMany: Mock;
  };
  client: { update: Mock; findUnique: Mock };
  auditEvent: { createMany: Mock };
};

beforeEach(() => {
  vi.clearAllMocks();

  mockPrisma.$transaction.mockImplementation((callback: (client: typeof mockPrisma) => unknown) => callback(mockPrisma));

  vi.mocked(createAndSendForms).mockImplementation(
    async (_clientId: string, formTypes: FormType[], sendEmail: (links: FormLink[]) => Promise<void>) => {
      await sendEmail(formTypes.map((formType) => ({ formType, token: `token-${formType}` })));
      return formTypes.map(
        (formType) =>
          ({ id: `form-${formType}`, form_type: formType, status: "pending", submitted_at: null }) as unknown as Form
      );
    }
  );

  vi.mocked(findClientByEmail).mockResolvedValue({
    id: "1",
    email: "test@test.com",
    name: "John",
    status: "active",
  } as unknown as Client);

  vi.mocked(sendFormLink).mockResolvedValue(undefined);

  mockPrisma.form.findFirst.mockResolvedValue(null);
  mockPrisma.form.findMany.mockResolvedValue([]);
});

describe("formController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sendFormRes = () =>
    ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as SendFormRes & {
      status: Mock;
      json: Mock;
    };
  const sendFormReq = (email: string, formType: string) =>
    ({ body: { email }, params: { formType } }) as unknown as SendFormReq;

  test("sendForm returns 400 if input invalid", async () => {
    const res = sendFormRes();
    await sendForm(sendFormReq("", FORM_TYPES[0]), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Invalid input" });

    const secondRes = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "NOT_A_FORM"), secondRes);
    expect(secondRes.status).toHaveBeenCalledWith(400);
    expect(createAndSendForms).not.toHaveBeenCalled();
  });

  test("sendForm returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", FORM_TYPES[0]), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: CLIENT_NOT_FOUND });
  });

  test("sendForm returns 409 and sends nothing if the client is inactive", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: "John",
      status: "inactive",
    } as unknown as Client);
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", FORM_TYPES[0]), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "This client is inactive. Activate them before sending forms.",
    });
    expect(createAndSendForms).not.toHaveBeenCalled();
    expect(sendFormLink).not.toHaveBeenCalled();
  });

  test("sendForm creates the form and emails its link", async () => {
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "YSQ"), res);

    expect(createAndSendForms).toHaveBeenCalledWith("1", ["YSQ"], expect.any(Function));
    expect(sendFormLink).toHaveBeenCalledWith({
      to: "test@test.com",
      token: "token-YSQ",
      formType: "YSQ",
      clientName: "John",
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      message: "Form sent via email",
      form: { formType: "YSQ", status: "pending", submittedAt: null },
    });
  });

  test("sendForm sets clientName to undefined if client.name is null", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: null,
      status: "active",
    } as unknown as Client);
    await sendForm(sendFormReq("test@test.com", "YSQ"), sendFormRes());
    expect(sendFormLink).toHaveBeenCalledWith(expect.objectContaining({ clientName: undefined }));
  });

  test("sendForm returns 409 if a pending form already exists", async () => {
    vi.mocked(createAndSendForms).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6",
      })
    );
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: "Active token already exists for this form" });
  });

  test("sendForm returns 502 if email delivery fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createAndSendForms).mockRejectedValue(
      new EmailDeliveryError({ cause: "Resend down" })
    );
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      error:
        "The email could not be delivered, so no form was sent. Check the client's email address and try again.",
    });
  });

  test("sendForm returns 503 if the database is unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createAndSendForms).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Can't reach database", {
        code: "P1001",
        clientVersion: "6",
      })
    );
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(503);
  });

  test("sendForm returns 500 on an unexpected error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(findClientByEmail).mockRejectedValue(new Error("boom"));
    const res = sendFormRes();
    await sendForm(sendFormReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test("validateToken returns 400 if missing token", async () => {
    const req = { query: {} } as unknown as ValidateTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as ValidateTokenRes;

    await validateToken(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      valid: false,
      message: "Missing token",
    });
  });

  test("validateToken returns 403 if token invalid", async () => {
    vi.mocked(getValidFormByToken).mockResolvedValue(null);
    const req = { query: { token: "invalid" } } as unknown as ValidateTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as ValidateTokenRes;

    await validateToken(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      valid: false,
      message: "Token is invalid or expired",
    });
  });

  test("validateToken returns valid form info", async () => {
    const mockForm = {
      form_type: FORM_TYPES[0],
      client: { name: "John", dob: "2000-01-01" },
    };
    vi.mocked(getValidFormByToken).mockResolvedValue(
      mockForm as unknown as ValidForm,
    );
    const req = { query: { token: "valid" } } as unknown as ValidateTokenReq;
    const res = { json: vi.fn() } as unknown as ValidateTokenRes;

    await validateToken(req, res);

    expect(res.json).toHaveBeenCalledWith({
      valid: true,
      questionnaire: mockForm.form_type,
      client: { name: "John", dob: "2000-01-01" },
    });
  });

  test("validateToken returns valid form info with null client fields if missing", async () => {
    const mockForm = {
      form_type: FORM_TYPES[0],
      client: {},
    };
    vi.mocked(getValidFormByToken).mockResolvedValue(
      mockForm as unknown as ValidForm,
    );

    const req = { query: { token: "valid" } } as unknown as ValidateTokenReq;
    const res = { json: vi.fn() } as unknown as ValidateTokenRes;

    await validateToken(req, res);

    expect(res.json).toHaveBeenCalledWith({
      valid: true,
      questionnaire: mockForm.form_type,
      client: { name: null, dob: null },
    });
  });

  test("validateToken handles server error", async () => {
    vi.mocked(getValidFormByToken).mockRejectedValue(new Error("DB error"));
    const req = { query: { token: "valid" } } as unknown as ValidateTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as ValidateTokenRes;

    await validateToken(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      valid: false,
      message: "Server error validating token",
    });
  });

  const revokeRes = () =>
    ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as RevokeTokenRes & {
      status: Mock;
      json: Mock;
    };
  const revokeReq = (email: string, formType: string) =>
    ({ body: { email }, params: { formType } }) as unknown as RevokeTokenReq;

  test("revokeFormToken returns 400 if input invalid", async () => {
    const res = revokeRes();
    await revokeFormToken(revokeReq("", FORM_TYPES[0]), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Invalid input" });
  });

  test("revokeFormToken returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);
    const res = revokeRes();
    await revokeFormToken(revokeReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: CLIENT_NOT_FOUND });
  });

  test("revokeFormToken returns 404 if there is no pending form", async () => {
    mockPrisma.form.updateManyAndReturn.mockResolvedValue([]);
    const res = revokeRes();
    await revokeFormToken(revokeReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "No active form tokens found to revoke" });
    expect(mockPrisma.auditEvent.createMany).not.toHaveBeenCalled();
  });

  test("revokeFormToken revokes pending forms, records form_revoked, and returns the revoke time", async () => {
    mockPrisma.form.updateManyAndReturn.mockResolvedValue([{ id: "form-7" }]);
    const res = revokeRes();
    await revokeFormToken(revokeReq("test@test.com", "YSQ"), res);

    expect(mockPrisma.form.updateManyAndReturn).toHaveBeenCalledWith({
      where: { client_id: "1", form_type: "YSQ", status: "pending" },
      data: { status: "revoked", revoked_at: expect.any(Date) },
      select: { id: true },
    });
    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "form_revoked", client_id: "1", form_id: "form-7", form_type: "YSQ" }],
    });
    const revokedAt = mockPrisma.form.updateManyAndReturn.mock.calls[0]![0].data.revoked_at;
    expect(res.json).toHaveBeenCalledWith({
      message: "Form token(s) revoked successfully",
      revokedAt,
    });
  });

  test("revokeFormToken handles server error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockPrisma.form.updateManyAndReturn.mockRejectedValue(new Error("DB error"));
    const res = revokeRes();
    await revokeFormToken(revokeReq("test@test.com", "YSQ"), res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Failed to revoke form token" });
  });

  const infoRes = () =>
    ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as UpdateClientInfoRes & {
      status: Mock;
      json: Mock;
    };
  const infoReq = (body: unknown) => ({ body }) as unknown as UpdateClientInfoReq;

  test.each([
    ["no body", undefined, "Missing required fields"],
    ["no token", { name: "John", dob: "2000-01-01" }, "Missing required fields"],
    ["no name", { token: "t", dob: "2000-01-01" }, "Please enter your full name"],
    ["a blank name", { token: "t", name: "   ", dob: "2000-01-01" }, "Please enter your full name"],
    ["a non-string name", { token: "t", name: ["John"], dob: "2000-01-01" }, "Please enter your full name"],
    ["a name over 100 characters", { token: "t", name: "a".repeat(101), dob: "2000-01-01" }, "Name must be 100 characters or fewer"],
    ["no date of birth", { token: "t", name: "John" }, "Please enter a valid date of birth"],
    ["a future date of birth", { token: "t", name: "John", dob: "2999-01-01" }, "Please enter a valid date of birth"],
    ["a date of birth before 1900", { token: "t", name: "John", dob: "1899-12-31" }, "Please enter a valid date of birth"],
    ["an impossible date", { token: "t", name: "John", dob: "2001-02-30" }, "Please enter a valid date of birth"],
  ])("updateClientInfo rejects %s with a message the patient sees", async (_label, body, error) => {
    const res = infoRes();
    await updateClientInfo(infoReq(body), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error });
    expect(validateTokenOrFail).not.toHaveBeenCalled();
    expect(mockPrisma.client.update).not.toHaveBeenCalled();
  });

  test("updateClientInfo skips update when token is invalid or expired", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue(null);
    await updateClientInfo(infoReq({ token: "t", name: "John", dob: "2000-01-01" }), infoRes());
    expect(mockPrisma.client.update).not.toHaveBeenCalled();
  });

  test("updateClientInfo saves the trimmed name and date of birth, and records client_info_updated", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue({
      id: "form-9",
      form_type: "SMI",
      client: { id: "1" },
    } as unknown as ValidForm);
    const res = infoRes();
    await updateClientInfo(infoReq({ token: "t", name: "  John Smith  ", dob: "2000-01-31" }), res);

    expect(mockPrisma.client.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { name: "John Smith", dob: new Date("2000-01-31T00:00:00.000Z") },
    });
    expect(mockPrisma.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_info_updated", client_id: "1", form_id: "form-9", form_type: "SMI" }],
    });
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  test("updateClientInfo handles server error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(validateTokenOrFail).mockRejectedValue(new Error("DB error"));
    const res = infoRes();
    await updateClientInfo(infoReq({ token: "t", name: "John", dob: "2000-01-01" }), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Server error updating client info" });
  });

  const multiRes = () =>
    ({ status: vi.fn().mockReturnThis(), json: vi.fn() }) as unknown as SendMultipleFormsRes & {
      status: Mock;
      json: Mock;
    };
  const multiReq = (email?: string) =>
    ({ body: email === undefined ? {} : { email } }) as unknown as SendMultipleFormsReq;

  test("sendMultipleForms returns 400 if email is missing", async () => {
    const res = multiRes();
    await sendMultipleForms(multiReq(), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Email required" });
  });

  test("sendMultipleForms returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);
    const res = multiRes();
    await sendMultipleForms(multiReq("notfound@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: CLIENT_NOT_FOUND });
  });

  test("sendMultipleForms returns 409 and sends nothing if the client is inactive", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: "John",
      status: "inactive",
    } as unknown as Client);
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "This client is inactive. Activate them before sending forms.",
    });
    expect(createAndSendForms).not.toHaveBeenCalled();
  });

  test("sendMultipleForms only counts usable pending forms and non-SMI submissions as blocking", async () => {
    await sendMultipleForms(multiReq("test@test.com"), multiRes());
    expect(mockPrisma.form.findMany).toHaveBeenCalledWith({
      where: {
        client_id: "1",
        OR: [
          { status: "pending", token_expires_at: { gte: expect.any(Date) } },
          { status: "submitted", form_type: { not: "SMI" } },
        ],
      },
      select: { form_type: true },
    });
  });

  test("sendMultipleForms sends every form type when nothing is blocking", async () => {
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);

    expect(createAndSendForms).toHaveBeenCalledWith("1", [...FORM_TYPES], expect.any(Function));
    expect(sendMultipleFormLinks).toHaveBeenCalledWith({
      email: "test@test.com",
      clientName: "John",
      links: FORM_TYPES.map((formType) => ({ formType, token: `token-${formType}` })),
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      message: "Forms sent via email",
      sentForms: FORM_TYPES.map((formType) => ({
        formType,
        status: "pending",
        submittedAt: null,
      })),
    });
  });

  test("sendMultipleForms skips form types that are blocked", async () => {
    mockPrisma.form.findMany.mockResolvedValue([{ form_type: "YSQ" }, { form_type: "BECKS" }]);
    await sendMultipleForms(multiReq("test@test.com"), multiRes());
    expect(createAndSendForms).toHaveBeenCalledWith(
      "1",
      FORM_TYPES.filter((type) => type !== "YSQ" && type !== "BECKS"),
      expect.any(Function)
    );
  });

  test("sendMultipleForms returns 409 if every form type is blocked", async () => {
    mockPrisma.form.findMany.mockResolvedValue(FORM_TYPES.map((form_type) => ({ form_type })));
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "No forms to send. Active tokens or submitted forms already exist.",
    });
    expect(createAndSendForms).not.toHaveBeenCalled();
  });

  test("sendMultipleForms sets clientName to undefined when client.name is null", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: null,
      status: "active",
    } as unknown as Client);
    await sendMultipleForms(multiReq("test@test.com"), multiRes());
    expect(sendMultipleFormLinks).toHaveBeenCalledWith(
      expect.objectContaining({ clientName: undefined })
    );
  });

  test("sendMultipleForms returns 502 if email delivery fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createAndSendForms).mockRejectedValue(new EmailDeliveryError());
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(502);
  });

  test("sendMultipleForms returns 409 if a pending form was created concurrently", async () => {
    vi.mocked(createAndSendForms).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6",
      })
    );
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(409);
  });

  test("sendMultipleForms returns 503 if the database is unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockPrisma.form.findMany.mockRejectedValue(
      new Prisma.PrismaClientInitializationError("Can't reach database", "6")
    );
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(503);
  });

  test("sendMultipleForms returns 500 on an unexpected error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(findClientByEmail).mockRejectedValue(new Error("boom"));
    const res = multiRes();
    await sendMultipleForms(multiReq("test@test.com"), res);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  test("returns 400 if email query is missing", async () => {
    const req = { query: {} } as unknown as GetAllSMIFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Email is required" });
  });

  test("returns 404 if client not found", async () => {
    mockPrisma.client.findUnique.mockResolvedValue(null);

    const req = {
      query: { email: "test@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: CLIENT_NOT_FOUND });
  });

  test("returns empty array if client has no submitted SMI forms", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({
      id: "1",
      name: "John Doe",
      forms: [],
    } as unknown as Client);

    const req = {
      query: { email: "test@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = { json: vi.fn() } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(res.json).toHaveBeenCalledWith({
      clientName: "John Doe",
      smiForms: [],
    });
  });

  test("returns null scores for an SMI form without a result row", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({
      id: "1",
      name: "John Doe",
      forms: [{ id: "form1", submitted_at: new Date("2025-01-01T00:00:00Z"), smiResult: null }],
    } as unknown as Client);

    const req = { query: { email: "test@test.com" } } as unknown as GetAllSMIFormsReq;
    const res = { json: vi.fn() } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    const [{ smiForms }] = vi.mocked(res.json).mock.calls[0] as [{ smiForms: { smiScores: Record<string, unknown> }[] }];
    expect(Object.keys(smiForms[0]!.smiScores)).toHaveLength(14);
    expect(Object.values(smiForms[0]!.smiScores).every((score) => score === null)).toBe(true);
  });

  test("returns submitted SMI forms correctly", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({
      id: "1",
      name: "John Doe",
      forms: [
        {
          id: "form1",
          submitted_at: new Date("2025-01-01T00:00:00Z"),
          smiResult: {
            smi_dp_score: 1,
            smi_dss_score: 2,
            smi_ba_score: 3,
            smi_sa_score: 4,
            smi_cs_score: 5,
            smi_ic_score: 6,
            smi_uc_score: 7,
            smi_cc_score: 8,
            smi_vc_score: 9,
            smi_dc_score: 10,
            smi_pp_score: 11,
            smi_ac_score: 12,
            smi_ec_score: 13,
            smi_ha_score: 14,
          },
        },
      ],
    } as unknown as Client);

    const req = {
      query: { email: "test@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = { json: vi.fn() } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(mockPrisma.client.findUnique).toHaveBeenCalledWith({
      where: { email: "test@test.com" },
      select: {
        name: true,
        forms: {
          where: { form_type: "SMI", smiResult: { isNot: null } },
          orderBy: { submitted_at: "desc" },
          select: {
            id: true,
            submitted_at: true,
            smiResult: { omit: { form_id: true, form_type: true } },
          },
        },
      },
    });
    expect(res.json).toHaveBeenCalledWith({
      clientName: "John Doe",
      smiForms: [
        {
          id: "form1",
          submittedAt: new Date("2025-01-01T00:00:00Z"),
          smiScores: {
            dp: 1,
            dss: 2,
            ba: 3,
            sa: 4,
            cs: 5,
            ic: 6,
            uc: 7,
            cc: 8,
            vc: 9,
            dc: 10,
            pp: 11,
            ac: 12,
            ec: 13,
            ha: 14,
          },
        },
      ],
    });
  });

  test("handles server errors and returns 500", async () => {
    mockPrisma.client.findUnique.mockRejectedValue(new Error("DB error"));

    const req = {
      query: { email: "test@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
  });

  test("returns clientName=null if client.name is undefined", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({
      id: "2",
      name: undefined,
      forms: [],
    } as unknown as Client);

    const req = {
      query: { email: "test2@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = {
      json: vi.fn(),
      status: vi.fn().mockReturnThis(),
    } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

    expect(res.json).toHaveBeenCalledWith({
      clientName: null,
      smiForms: [],
    });
  });
});
