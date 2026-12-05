import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { Prisma, type Client, type Form } from "@prisma/client";
import prisma from "../prisma/client";
import { sendFormLink } from "../utils/sendFormLink";
import { findClientByEmail } from "../utils/clientUtils";
import { parseDateStrict } from "../utils/dates";
import { getValidFormByToken, validateTokenOrFail } from "../controllers/formControllerHelpers/formTokenHelpers";
import {
  sendForm,
  sendMultipleForms,
  validateToken,
  revokeFormToken,
  updateClientInfo,
  getAllSubmittedSMIForms,
} from "../controllers/formController";
import { FORM_TYPES } from "../data/formTypes";
import { sendMultipleFormLinks } from "../utils/sendMultipleFormLinks";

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
    form: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    client: {
      update: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("../utils/tokens", () => ({
  generateToken: vi.fn(() => "mocked-token"),
  computeExpiry: vi.fn(() => new Date("2099-01-01T00:00:00Z")),
}));

vi.mock("../utils/formHelpers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils/formHelpers")>();
  return { ...actual };
});

vi.mock("../utils/sendFormLink", () => ({
  sendFormLink: vi.fn(),
}));

vi.mock("../utils/clientUtils", () => ({
  findClientByEmail: vi.fn(),
}));

vi.mock("../utils/formUtils", () => ({
  deactivateInvalidActiveForms: vi.fn(),
}));

vi.mock("../utils/dates", () => ({
  parseDateStrict: vi.fn((d: string) => new Date(d)),
}));

vi.mock("../controllers/formControllerHelpers/formTokenHelpers", () => ({
  getValidFormByToken: vi.fn(),
  validateTokenOrFail: vi.fn(),
}));

vi.mock("../utils/sendMultipleFormLinks", () => ({
  sendMultipleFormLinks: vi.fn(),
}));

const mockPrisma = prisma as unknown as {
  form: {
    create: Mock;
    findMany: Mock;
    findFirst: Mock;
    findUnique: Mock;
    updateMany: Mock;
    deleteMany: Mock;
  };
  client: { update: Mock; findUnique: Mock };
};

beforeEach(() => {
  vi.clearAllMocks();

  mockPrisma.form.create.mockResolvedValue({
    id: "new-form",
    token: "mocked-token",
    clientId: "1",
    form_type: FORM_TYPES[0],
    token_sent_at: new Date(),
    token_expires_at: new Date("2099-01-01T00:00:00Z"),
    is_active: true,
    submitted_at: null,
  } as unknown as Form);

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

  test("sendForm returns 400 if input invalid", async () => {
    const req = {
      body: { email: "" },
      params: { formType: "invalid" },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Invalid input" });
  });

  test("sendForm returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);
    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Client not found" });
  });

  test("sendForm returns 409 and sends nothing if the client is inactive", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: "John",
      status: "inactive",
    } as unknown as Client);
    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "This client is inactive. Activate them before sending forms.",
    });
    expect(mockPrisma.form.create).not.toHaveBeenCalled();
    expect(sendFormLink).not.toHaveBeenCalled();
  });

  test("sendForm returns 400 if active token exists", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: "John", status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.findFirst.mockResolvedValue({ id: "existing" } as unknown as Form);

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Active token already exists for this form",
    });
  });

  test("should handle unexpected errors and return 500", async () => {
    vi.mocked(findClientByEmail).mockRejectedValue(new Error("DB error"));

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error:
        "Something went wrong. If this keeps happening please contact support.",
    });
  });

  test("sendForm returns 502 if email delivery fails", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: "John", status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.create.mockResolvedValue({
      id: "new-form",
      token: "mocked-token",
    } as unknown as Form);

    vi.mocked(sendFormLink).mockRejectedValueOnce(
      new Error("Email delivery failed"),
    );

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      error:
        "The form was created but the email could not be delivered. Check the client's email address.",
    });
  });

  test("sendForm returns 503 if a Prisma error occurs", async () => {
    vi.mocked(findClientByEmail).mockRejectedValue(
      new Prisma.PrismaClientInitializationError("Connection failed", "5.0.0"),
    );

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      error: "Service temporarily unavailable. Please try again in a moment.",
    });
  });

  test("sendForm successfully creates a new form and sends email", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: "John", status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.create.mockResolvedValue({
      id: "new-form",
      token: "mocked-token",
      clientId: mockClient.id,
      form_type: FORM_TYPES[0],
      token_sent_at: new Date(),
      token_expires_at: new Date("2099-01-01T00:00:00Z"),
      is_active: true,
      submitted_at: null,
    } as unknown as Form);


    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(mockPrisma.form.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          token: "mocked-token",
          clientId: mockClient.id,
          form_type: FORM_TYPES[0],
          is_active: true,
          submitted_at: null,
        }),
      }),
    );

    expect(sendFormLink).toHaveBeenCalledWith(
      expect.objectContaining({
        to: mockClient.email,
        token: "mocked-token",
        formType: FORM_TYPES[0],
        clientName: mockClient.name,
      }),
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Form sent via email",
        form: {
          token: "mocked-token",
          formType: FORM_TYPES[0],
          submittedAt: null,
          isActive: true,
        },
      }),
    );
  });

  test("sendForm sets clientName to undefined if client.name is null", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: null, status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.create.mockResolvedValue({
      id: "new-form",
      token: "mocked-token",
      clientId: mockClient.id,
      form_type: FORM_TYPES[0],
      token_sent_at: new Date(),
      token_expires_at: new Date("2099-01-01T00:00:00Z"),
      is_active: true,
      submitted_at: null,
    } as unknown as Form);


    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as SendFormReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendFormRes;

    await sendForm(req, res);

    expect(sendFormLink).toHaveBeenCalledWith(
      expect.objectContaining({
        to: mockClient.email,
        token: "mocked-token",
        formType: FORM_TYPES[0],
        clientName: undefined,
      }),
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Form sent via email",
        form: {
          token: "mocked-token",
          formType: FORM_TYPES[0],
          submittedAt: null,
          isActive: true,
        },
      }),
    );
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

  test("revokeFormToken returns 400 if input invalid", async () => {
    const req = {
      body: { email: "" },
      params: { formType: "invalid" },
    } as unknown as RevokeTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as RevokeTokenRes;
    await revokeFormToken(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test("revokeFormToken returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);
    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as RevokeTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as RevokeTokenRes;
    await revokeFormToken(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test("revokeFormToken returns 404 if no active forms", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
    } as unknown as Client);
    mockPrisma.form.updateMany.mockResolvedValue({ count: 0 });
    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as RevokeTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as RevokeTokenRes;
    await revokeFormToken(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test("revokeFormToken revokes forms successfully", async () => {
    const revokedAt = new Date();
    const mockClient = { id: "1" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.form.findFirst.mockResolvedValue({
      revoked_at: revokedAt,
    } as unknown as Form);

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as RevokeTokenReq;
    const res = { json: vi.fn() } as unknown as RevokeTokenRes;
    await revokeFormToken(req, res);
    expect(res.json).toHaveBeenCalledWith({
      message: "Form token(s) revoked successfully",
      revokedAt,
    });
  });

  test("revokeFormToken sets revokedAt to null if no revoked form is found", async () => {
    const mockClient = { id: "1" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );
    mockPrisma.form.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.form.findFirst.mockResolvedValue(null);

    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as RevokeTokenReq;
    const res = { json: vi.fn() } as unknown as RevokeTokenRes;

    await revokeFormToken(req, res);

    expect(res.json).toHaveBeenCalledWith({
      message: "Form token(s) revoked successfully",
      revokedAt: null,
    });
  });

  test("revokeFormToken handles server error", async () => {
    vi.mocked(findClientByEmail).mockRejectedValue(new Error("DB error"));
    const req = {
      body: { email: "test@test.com" },
      params: { formType: FORM_TYPES[0] },
    } as unknown as RevokeTokenReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as RevokeTokenRes;

    await revokeFormToken(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: "Failed to revoke form token",
    });
  });

  test("updateClientInfo returns 400 if missing fields", async () => {
    const req = { body: {} } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test("updateClientInfo returns 400 if name exceeds 100 characters", async () => {
    const req = {
      body: { token: "t", name: "a".repeat(101), dob: "2000-01-01" },
    } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Name is too long" });
  });

  test("updateClientInfo skips update when token is invalid or expired", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue(null);
    const req = {
      body: { token: "t", name: "John", dob: "2000-01-01" },
    } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(mockPrisma.client.update).not.toHaveBeenCalled();
  });

  test("updateClientInfo returns 404 if client not found on form", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue({ client: null } as unknown as ValidForm);
    const req = {
      body: { token: "t", name: "John", dob: "2000-01-01" },
    } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test("updateClientInfo returns 400 if dob invalid", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue({
      client: { id: "1" },
    } as unknown as ValidForm);
    vi.mocked(parseDateStrict).mockReturnValue(null);
    const req = {
      body: { token: "t", name: "John", dob: "invalid" },
    } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test("updateClientInfo updates client successfully", async () => {
    vi.mocked(validateTokenOrFail).mockResolvedValue({
      client: { id: "1" },
    } as unknown as ValidForm);
    vi.mocked(parseDateStrict).mockReturnValue(new Date("2000-01-01"));
    const req = {
      body: { token: "t", name: "John", dob: "2000-01-01" },
    } as unknown as UpdateClientInfoReq;
    const res = { json: vi.fn() } as unknown as UpdateClientInfoRes;
    await updateClientInfo(req, res);
    expect(mockPrisma.client.update).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  test("updateClientInfo handles server error", async () => {
    vi.mocked(validateTokenOrFail).mockRejectedValue(new Error("DB error"));
    const req = {
      body: { token: "t", name: "John", dob: "2000-01-01" },
    } as unknown as UpdateClientInfoReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as UpdateClientInfoRes;

    await updateClientInfo(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error updating client info",
    });
  });

  test("sendMultipleForms returns 400 if email is missing", async () => {
    const req = { body: {} } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Email required" });
  });

  test("sendMultipleForms returns 404 if client not found", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue(null);

    const req = {
      body: { email: "notfound@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Client not found" });
  });

  test("sendMultipleForms returns 409 and sends nothing if the client is inactive", async () => {
    vi.mocked(findClientByEmail).mockResolvedValue({
      id: "1",
      email: "test@test.com",
      name: "John",
      status: "inactive",
    } as unknown as Client);

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "This client is inactive. Activate them before sending forms.",
    });
    expect(mockPrisma.form.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.form.create).not.toHaveBeenCalled();
    expect(sendMultipleFormLinks).not.toHaveBeenCalled();
  });

  test("sendMultipleForms returns 409 if no forms to send", async () => {
    mockPrisma.form.findMany.mockResolvedValue(
      FORM_TYPES.map((form_type) => ({ form_type, is_active: true, submitted_at: null })) as unknown as Form[]
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message:
        "No forms to send. Active tokens or submitted forms already exist.",
    });
  });

  test("sendMultipleForms creates forms and calls sendMultipleFormLinks", async () => {
    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(mockPrisma.form.create).toHaveBeenCalledTimes(FORM_TYPES.length);
    expect(sendMultipleFormLinks).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "test@test.com",
        clientName: "John",
        forms: expect.any(Array),
      }),
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Forms sent via email",
        sentForms: expect.any(Array),
      }),
    );
  });

  test("sendMultipleForms handles unexpected errors and returns 500", async () => {
    vi.mocked(findClientByEmail).mockRejectedValue(new Error("DB error"));

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error:
        "Something went wrong. If this keeps happening please contact support.",
    });
  });

  test("sendMultipleForms returns 502 if email delivery fails", async () => {
    vi.mocked(sendMultipleFormLinks).mockRejectedValueOnce(
      new Error("Email delivery failed"),
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(mockPrisma.form.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: expect.any(Array) } },
    });
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      error:
        "The email could not be delivered and the form tokens have been cancelled. Please check the client's email address and try again.",
    });
  });

  test("sendMultipleForms returns 503 if a Prisma error occurs", async () => {
    vi.mocked(findClientByEmail).mockRejectedValue(
      new Prisma.PrismaClientInitializationError("Connection failed", "5.0.0"),
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      error: "Service temporarily unavailable. Please try again in a moment.",
    });
  });

  test("skips creating form if existing active form exists", async () => {
    mockPrisma.form.findMany.mockResolvedValue(
      FORM_TYPES.map((form_type) => ({ form_type, is_active: true, submitted_at: null })) as unknown as Form[]
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(mockPrisma.form.create).toHaveBeenCalledTimes(0);
    expect(res.status).toHaveBeenCalledWith(409);
  });

  test("skips creating form if submitted form exists and formType !== SMI", async () => {
    mockPrisma.form.findMany.mockResolvedValue([
      { form_type: "YSQ", is_active: false, submitted_at: new Date() },
    ] as unknown as Form[]);

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(mockPrisma.form.create).toHaveBeenCalledTimes(FORM_TYPES.length - 1);
  });

  test("creates SMI form even if a submitted form exists", async () => {
    mockPrisma.form.findMany.mockResolvedValue([
      { form_type: "SMI", is_active: false, submitted_at: new Date() },
    ] as unknown as Form[]);

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(mockPrisma.form.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ form_type: "SMI" }),
      }),
    );
  });

  test("sendMultipleForms passes clientName when client has a name", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: "John Doe", status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(sendMultipleFormLinks).toHaveBeenCalledWith(
      expect.objectContaining({
        clientName: "John Doe",
      }),
    );
  });

  test("sendMultipleForms sets clientName to undefined when client.name is null", async () => {
    const mockClient = { id: "1", email: "test@test.com", name: null, status: "active" };
    vi.mocked(findClientByEmail).mockResolvedValue(
      mockClient as unknown as Client,
    );

    const req = {
      body: { email: "test@test.com" },
    } as unknown as SendMultipleFormsReq;
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as SendMultipleFormsRes;

    await sendMultipleForms(req, res);

    expect(sendMultipleFormLinks).toHaveBeenCalledWith(
      expect.objectContaining({
        clientName: undefined,
      }),
    );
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
    expect(res.json).toHaveBeenCalledWith({ error: "Client not found" });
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

  test("returns submitted SMI forms correctly", async () => {
    mockPrisma.client.findUnique.mockResolvedValue({
      id: "1",
      name: "John Doe",
      forms: [
        {
          id: "form1",
          submitted_at: new Date("2025-01-01T00:00:00Z"),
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
      ],
    } as unknown as Client);

    const req = {
      query: { email: "test@test.com" },
    } as unknown as GetAllSMIFormsReq;
    const res = { json: vi.fn() } as unknown as GetAllSMIFormsRes;

    await getAllSubmittedSMIForms(req, res);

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
