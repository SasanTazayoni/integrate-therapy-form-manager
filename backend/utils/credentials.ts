import crypto from "crypto";

const digest = (value: string) => crypto.createHash("sha256").update(value).digest();

export const safeCompare = (received: string, expected: string): boolean =>
  crypto.timingSafeEqual(digest(received), digest(expected));

export function credentialsMatch(
  username: string,
  password: string,
  expected: { username: string; password: string }
): boolean {
  const usernameMatches = safeCompare(username, expected.username);
  const passwordMatches = safeCompare(password, expected.password);
  return usernameMatches && passwordMatches;
}
