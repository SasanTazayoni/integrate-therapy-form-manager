import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import type { Request, Response } from "express";
import {
  getClientFormsStatusHandler,
  createClientHandler,
  deleteClientByEmailHandler,
  deactivateClientHandler,
  activateClientHandler,
} from "./clientsController";
import { getClientFormsStatus, createClient } from "./clientsService";
import { deleteClientByEmail } from "./clientDeletion";
import { deactivateClient, activateClient } from "./clientStatus";
import {
  BadRequestError,
  CLIENT_NOT_FOUND,
  ConflictError,
  NotFoundError,
} from "../utils/httpErrors";

vi.mock("./clientsService");
vi.mock("./clientDeletion");
vi.mock("./clientStatus");

type MockResponse = { status: Mock; json: Mock };

const mockRes = (): MockResponse => {
  const result = {} as MockResponse;
  result.status = vi.fn().mockReturnValue(result);
  result.json = vi.fn().mockReturnValue(result);
  return result;
};

const call = async (
  handler: (req: Request, res: Response) => Promise<unknown>,
  req: Partial<Request>
) => {
  const result = mockRes();
  await handler(req as Request, result as unknown as Response);
  return result;
};

const client = { id: "client-1", email: "x@test.com" };

describe("clientsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("getClientFormsStatusHandler", () => {
    test("sends the client's status from the service unchanged", async () => {
      const status = { clientName: "John" } as Awaited<ReturnType<typeof getClientFormsStatus>>;
      vi.mocked(getClientFormsStatus).mockResolvedValue(status);

      const result = await call(getClientFormsStatusHandler, { query: { email: "x@test.com" } });

      expect(getClientFormsStatus).toHaveBeenCalledWith("x@test.com");
      expect(result.status).not.toHaveBeenCalled();
      expect(result.json).toHaveBeenCalledWith(status);
    });

    test.each([
      ["a missing email", new BadRequestError("Email is required"), 400],
      ["an unknown client", new NotFoundError(CLIENT_NOT_FOUND), 404],
    ])("returns the error's own status and message for %s", async (_label, error, status) => {
      vi.mocked(getClientFormsStatus).mockRejectedValue(error);

      const result = await call(getClientFormsStatusHandler, { query: {} });

      expect(result.status).toHaveBeenCalledWith(status);
      expect(result.json).toHaveBeenCalledWith({ error: error.message });
    });

    test("returns a generic 500 for an unexpected error, without leaking its message", async () => {
      vi.mocked(getClientFormsStatus).mockRejectedValue(new Error("connection reset"));

      const result = await call(getClientFormsStatusHandler, { query: { email: "x@test.com" } });

      expect(result.status).toHaveBeenCalledWith(500);
      expect(result.json).toHaveBeenCalledWith({ error: "Internal server error" });
    });
  });

  describe("createClientHandler", () => {
    test("creates the client from the request body and returns 201", async () => {
      vi.mocked(createClient).mockResolvedValue(client as never);

      const result = await call(createClientHandler, {
        body: { email: "x@test.com", name: "John", dob: "2000-01-01" },
      });

      expect(createClient).toHaveBeenCalledWith({ email: "x@test.com", name: "John", dob: "2000-01-01" });
      expect(result.status).toHaveBeenCalledWith(201);
      expect(result.json).toHaveBeenCalledWith({ message: "Client added" });
    });

    test.each([
      ["a missing email", new BadRequestError("Email is required"), 400],
      ["an invalid date of birth", new BadRequestError("Please enter a valid date of birth"), 400],
      ["an email that already exists", new ConflictError("A client with this email already exists"), 409],
    ])("returns the error's own status and message for %s", async (_label, error, status) => {
      vi.mocked(createClient).mockRejectedValue(error);

      const result = await call(createClientHandler, { body: {} });

      expect(result.status).toHaveBeenCalledWith(status);
      expect(result.json).toHaveBeenCalledWith({ error: error.message });
    });

    test("returns 400 if there is no request body", async () => {
      vi.mocked(createClient).mockRejectedValue(new BadRequestError("Email is required"));

      const result = await call(createClientHandler, {});

      expect(createClient).toHaveBeenCalledWith({ email: undefined, name: undefined, dob: undefined });
      expect(result.status).toHaveBeenCalledWith(400);
    });

    test("returns a generic 500 for an unexpected error", async () => {
      vi.mocked(createClient).mockRejectedValue(new Error("DB down"));

      const result = await call(createClientHandler, { body: { email: "x@test.com" } });

      expect(result.status).toHaveBeenCalledWith(500);
      expect(result.json).toHaveBeenCalledWith({ error: "Failed to create client" });
    });
  });

  describe.each([
    ["deleteClientByEmailHandler", deleteClientByEmailHandler, deleteClientByEmail, "Client and all forms deleted", "Failed to delete client"],
    ["deactivateClientHandler", deactivateClientHandler, deactivateClient, "Client deactivated", "Failed to deactivate client"],
    ["activateClientHandler", activateClientHandler, activateClient, "Client activated", "Failed to activate client"],
  ] as const)("%s", (_name, handler, service, successMessage, failureMessage) => {
    test("returns 400 without calling the service if the email is missing", async () => {
      const result = await call(handler, { query: {} });

      expect(result.status).toHaveBeenCalledWith(400);
      expect(result.json).toHaveBeenCalledWith({ error: "Email is required" });
      expect(service).not.toHaveBeenCalled();
    });

    test("returns 400 instead of crashing when the email is repeated in the query", async () => {
      const result = await call(handler, { query: { email: ["a@test.com", "b@test.com"] } });

      expect(result.status).toHaveBeenCalledWith(400);
      expect(result.json).toHaveBeenCalledWith({ error: "Email is required" });
      expect(service).not.toHaveBeenCalled();
    });

    test("returns a confirmation", async () => {
      vi.mocked(service).mockResolvedValue(client as never);

      const result = await call(handler, { query: { email: "x@test.com" } });

      expect(service).toHaveBeenCalledWith("x@test.com");
      expect(result.status).not.toHaveBeenCalled();
      expect(result.json).toHaveBeenCalledWith({ message: successMessage });
    });

    test("returns 404 'Client not found' for an unknown email", async () => {
      vi.mocked(service).mockRejectedValue(new NotFoundError(CLIENT_NOT_FOUND));

      const result = await call(handler, { query: { email: "nobody@test.com" } });

      expect(result.status).toHaveBeenCalledWith(404);
      expect(result.json).toHaveBeenCalledWith({ error: CLIENT_NOT_FOUND });
    });

    test("returns a generic 500 for an unexpected error", async () => {
      vi.mocked(service).mockRejectedValue(new Error("DB down"));

      const result = await call(handler, { query: { email: "x@test.com" } });

      expect(result.status).toHaveBeenCalledWith(500);
      expect(result.json).toHaveBeenCalledWith({ error: failureMessage });
    });
  });
});
