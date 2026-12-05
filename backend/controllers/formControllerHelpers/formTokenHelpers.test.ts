import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { getValidFormByToken, validateTokenOrFail } from "./formTokenHelpers";
import prisma from "../../prisma/client";
import { isFormTokenUsable } from "../../utils/formUtils";
import { hashToken } from "../../utils/tokens";
import type { Response } from "express";

vi.mock("../../prisma/client", () => {
  return {
    default: {
      form: {
        findUnique: vi.fn(),
      },
    },
  };
});

vi.mock("../../utils/formUtils", () => ({
  isFormTokenUsable: vi.fn(),
}));

const mockPrisma = prisma as unknown as {
  form: { findUnique: Mock };
};

type MockResponse = {
  status: Mock;
  json: Mock;
};

describe("getValidFormByToken", () => {
  const mockForm = { id: 1, token: "abc123", client: { status: "active" } };

  test("returns null if token is falsy", async () => {
    const result = await getValidFormByToken("");
    expect(result).toBeNull();
  });

  test("looks the form up by the token's hash, never the raw token", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(null);
    await getValidFormByToken("abc123");
    expect(mockPrisma.form.findUnique).toHaveBeenCalledWith({
      where: { token_hash: hashToken("abc123") },
      include: { client: true },
    });
  });

  test("returns null if prisma returns null", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(null);
    const result = await getValidFormByToken("abc123");
    expect(result).toBeNull();
  });

  test("returns null if form is not usable", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(mockForm);
    vi.mocked(isFormTokenUsable).mockReturnValue(false);
    const result = await getValidFormByToken("abc123");
    expect(result).toBeNull();
  });

  test("returns the form if token is valid and usable", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(mockForm);
    vi.mocked(isFormTokenUsable).mockReturnValue(true);
    const result = await getValidFormByToken("abc123");
    expect(result).toBe(mockForm);
  });

  test("returns null if the client has been deactivated", async () => {
    mockPrisma.form.findUnique.mockResolvedValue({
      ...mockForm,
      client: { status: "inactive" },
    });
    vi.mocked(isFormTokenUsable).mockReturnValue(true);
    const result = await getValidFormByToken("abc123");
    expect(result).toBeNull();
  });
});

describe("validateTokenOrFail", () => {
  const mockForm = { id: 1, token: "abc123", client: { status: "active" } };
  const mockRes: MockResponse = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns null and sends 403 if form is invalid", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(null);
    const result = await validateTokenOrFail("abc123", mockRes as unknown as Response);
    expect(result).toBeNull();
    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: "Token is invalid or expired",
      code: "INVALID_TOKEN",
    });
  });

  test("returns null and sends 403 if the client has been deactivated", async () => {
    mockPrisma.form.findUnique.mockResolvedValue({
      ...mockForm,
      client: { status: "inactive" },
    });
    vi.mocked(isFormTokenUsable).mockReturnValue(true);
    const result = await validateTokenOrFail("abc123", mockRes as unknown as Response);
    expect(result).toBeNull();
    expect(mockRes.status).toHaveBeenCalledWith(403);
  });

  test("returns the form if token is valid", async () => {
    mockPrisma.form.findUnique.mockResolvedValue(mockForm);
    vi.mocked(isFormTokenUsable).mockReturnValue(true);
    const result = await validateTokenOrFail("abc123", mockRes as unknown as Response);
    expect(result).toBe(mockForm);
    expect(mockRes.status).not.toHaveBeenCalled();
  });
});
