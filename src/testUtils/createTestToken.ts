import { TOKEN_KEY } from "../api/authSession";

const base64Url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function createTestToken(expiresInSeconds = 8 * 60 * 60, now = Date.now()): string {
  const header = base64Url({ alg: "HS256", typ: "JWT" });
  const payload = base64Url({ authenticated: true, exp: Math.floor(now / 1000) + expiresInSeconds });
  return `${header}.${payload}.test-signature`;
}

export function storeTestToken(expiresInSeconds?: number): string {
  const token = createTestToken(expiresInSeconds);
  sessionStorage.setItem(TOKEN_KEY, token);
  return token;
}
