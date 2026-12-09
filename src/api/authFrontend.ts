import api, { LOGIN_PATH } from "./api";
import { request } from "./request";
import { saveToken } from "./authSession";
import type { LoginResponse } from "../../backend/data/apiTypes";

type LoginResult = { ok: true } | { ok: false; error: string; retryAfter?: number };

export async function login(username: string, password: string): Promise<LoginResult> {
  const result = await request(
    () => api.post<LoginResponse>(LOGIN_PATH, { username, password }),
    "Network error. Please try again."
  );

  if (result.ok) {
    saveToken(result.data.token);
    return { ok: true };
  }
  if (result.status === 429) return { ok: false, error: result.error, retryAfter: result.retryAfter };
  if (result.status === 401) return { ok: false, error: "Invalid credentials" };
  return { ok: false, error: "Network error. Please try again." };
}
