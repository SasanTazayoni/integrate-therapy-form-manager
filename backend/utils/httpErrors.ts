import type { Response } from "express";
import { Prisma } from "../generated/prisma/client";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, message);
  }
}

export class EmailDeliveryError extends Error {
  constructor(options?: ErrorOptions) {
    super("Email delivery failed", options);
    this.name = "EmailDeliveryError";
  }
}

export const CLIENT_NOT_FOUND = "Client not found";

export const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export function respondWithError(res: Response, error: unknown, fallbackMessage: string) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({ error: fallbackMessage });
}
