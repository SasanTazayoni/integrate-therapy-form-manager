import { FormStatus } from "../generated/prisma/client";

export function isTokenExpired(expiresAt: Date, now = new Date()) {
  return expiresAt < now;
}

export function isFormTokenUsable(
  form: { status: FormStatus; token_expires_at: Date },
  now = new Date()
) {
  return form.status === FormStatus.pending && !isTokenExpired(form.token_expires_at, now);
}
