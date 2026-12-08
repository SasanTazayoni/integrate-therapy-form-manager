import api, { LOGIN_PATH } from "./api";
import axios from "axios";
import { saveToken } from "./authSession";

type LoginResult = { ok: true } | { ok: false; error: string; retryAfter?: number };

export async function login(
  username: string,
  password: string
): Promise<LoginResult> {
  try {
    const response = await api.post<{ token: string }>(LOGIN_PATH, {
      username,
      password,
    });
    saveToken(response.data.token);
    return { ok: true };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 429) {
        return {
          ok: false,
          error: error.response.data?.error ?? "Too many attempts, please wait",
          retryAfter: error.response.data?.retryAfter as number | undefined,
        };
      }
      if (error.response?.status === 401) {
        return { ok: false, error: "Invalid credentials" };
      }
    }
    return { ok: false, error: "Network error. Please try again." };
  }
}
