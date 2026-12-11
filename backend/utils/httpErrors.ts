import type { Response } from "express";
import { Prisma } from "../generated/prisma/client";
import type { ApiError, ApiErrorCode } from "../data/apiTypes";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: ApiErrorCode
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string, code?: ApiErrorCode) {
    super(400, message, code);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

export class ConflictError extends HttpError {
  constructor(message: string, code?: ApiErrorCode) {
    super(409, message, code);
  }
}

export class InvalidTokenError extends HttpError {
  constructor() {
    super(403, "Token is invalid or expired", "INVALID_TOKEN");
  }
}

export class EmailDeliveryError extends Error {
  formsLeftPending = false;

  constructor(options?: ErrorOptions) {
    super("Email delivery failed", options);
    this.name = "EmailDeliveryError";
  }
}

export const CLIENT_NOT_FOUND = "Client not found";

export const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export function respondWithError(
  res: Response<ApiError>,
  error: unknown,
  fallbackMessage: string,
  fallbackCode?: ApiErrorCode
) {
  if (error instanceof HttpError) {
    return res.status(error.status).json(error.code ? { error: error.message, code: error.code } : { error: error.message });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json(fallbackCode ? { error: fallbackMessage, code: fallbackCode } : { error: fallbackMessage });
}
