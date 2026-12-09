import axios from "axios";
import type { ApiError, ApiErrorCode } from "../../backend/data/apiTypes";
import { getErrorDisplay } from "../utils/getErrorDisplay";

export type ApiFailure = {
  ok: false;
  error: string;
  status?: number;
  code?: ApiErrorCode;
  retryAfter?: number;
};

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

export async function request<T>(send: () => Promise<{ data: T }>, fallbackError: string): Promise<ApiResult<T>> {
  try {
    const { data } = await send();
    return { ok: true, data };
  } catch (error: unknown) {
    if (!axios.isAxiosError<Partial<ApiError>>(error)) return { ok: false, error: fallbackError };
    const body = error.response?.data;
    return {
      ok: false,
      error: getErrorDisplay(error, fallbackError),
      status: error.response?.status,
      code: body?.code,
      retryAfter: body?.retryAfter,
    };
  }
}
