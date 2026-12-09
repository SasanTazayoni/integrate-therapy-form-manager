import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import type { Response } from "express";
import { Prisma } from "../generated/prisma/client";
import {
  BadRequestError,
  ConflictError,
  EmailDeliveryError,
  HttpError,
  InvalidTokenError,
  isPrismaError,
  NotFoundError,
  respondWithError,
} from "./httpErrors";

const mockRes = () => {
  const res = {} as { status: Mock; json: Mock };
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe("error classes", () => {
  test.each([
    [new BadRequestError("bad"), 400, "BadRequestError"],
    [new NotFoundError("missing"), 404, "NotFoundError"],
    [new ConflictError("taken"), 409, "ConflictError"],
    [new InvalidTokenError(), 403, "InvalidTokenError"],
  ])("%s carries its status and name", (error, status, name) => {
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(status);
    expect(error.name).toBe(name);
  });

  test("EmailDeliveryError keeps the underlying cause", () => {
    const cause = { message: "Resend down" };
    const error = new EmailDeliveryError({ cause });

    expect(error.message).toBe("Email delivery failed");
    expect(error.name).toBe("EmailDeliveryError");
    expect(error.cause).toBe(cause);
    expect(error).not.toBeInstanceOf(HttpError);
  });
});

describe("isPrismaError", () => {
  const known = new Prisma.PrismaClientKnownRequestError("Unique", { code: "P2002", clientVersion: "7" });

  test("matches a Prisma error with the given code", () => {
    expect(isPrismaError(known, "P2002")).toBe(true);
  });

  test("does not match a different code or a non-Prisma error", () => {
    expect(isPrismaError(known, "P2025")).toBe(false);
    expect(isPrismaError(new Error("P2002"), "P2002")).toBe(false);
  });
});

describe("respondWithError", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test("sends a typed error's own status and message", () => {
    const res = mockRes();

    respondWithError(res as unknown as Response, new ConflictError("taken"), "Fallback");

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: "taken" });
    expect(console.error).not.toHaveBeenCalled();
  });

  test("includes a typed error's code when it has one", () => {
    const res = mockRes();

    respondWithError(res as unknown as Response, new InvalidTokenError(), "Fallback");

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "Token is invalid or expired", code: "INVALID_TOKEN" });
  });

  test("sends the fallback code with the generic 500 when one is given", () => {
    const res = mockRes();

    respondWithError(res as unknown as Response, new Error("boom"), "Failed to submit form", "SUBMIT_ERROR");

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Failed to submit form", code: "SUBMIT_ERROR" });
  });

  test("logs anything else and sends a generic 500 with the fallback message", () => {
    const res = mockRes();
    const error = new Error("secret internals");

    respondWithError(res as unknown as Response, error, "Failed to do the thing");

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Failed to do the thing" });
    expect(console.error).toHaveBeenCalledWith("Failed to do the thing:", error);
  });
});
