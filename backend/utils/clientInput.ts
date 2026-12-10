import { BadRequestError } from "./httpErrors";
import { normalizeEmail } from "./normalizeEmail";
import { MAX_NAME_LENGTH } from "../data/clientLimits";

export { MAX_NAME_LENGTH };

export const EMAIL_REQUIRED = "Email is required";
export const INVALID_EMAIL = "Email is not valid";
export const NAME_REQUIRED = "Please enter your full name";
export const INVALID_NAME = "Name must be text";
export const NAME_TOO_LONG = "Name must be 100 characters or fewer";

export const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireEmail(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestError(EMAIL_REQUIRED);
  const email = normalizeEmail(value);
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) throw new BadRequestError(INVALID_EMAIL);
  return email;
}

const checkLength = (name: string): string => {
  if (name.length > MAX_NAME_LENGTH) throw new BadRequestError(NAME_TOO_LONG);
  return name;
};

export function requireName(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) throw new BadRequestError(NAME_REQUIRED);
  return checkLength(name);
}

export function optionalName(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new BadRequestError(INVALID_NAME);
  const name = value.trim();
  return name ? checkLength(name) : null;
}
