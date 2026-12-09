import { describe, test, expect } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import { request } from "./request";

const axiosError = (status: number | undefined, data?: unknown) => {
  const error = new AxiosError("Request failed with status code 500");
  if (status !== undefined) error.response = { status, data } as AxiosResponse;
  return error;
};

describe("request", () => {
  test("returns the response data on success", async () => {
    const result = await request(async () => ({ data: { message: "done" } }), "Fallback");

    expect(result).toEqual({ ok: true, data: { message: "done" } });
  });

  test("returns the server's error message, status and code", async () => {
    const result = await request(
      () => Promise.reject(axiosError(403, { error: "Token is invalid or expired", code: "INVALID_TOKEN" })),
      "Fallback"
    );

    expect(result).toEqual({
      ok: false,
      error: "Token is invalid or expired",
      status: 403,
      code: "INVALID_TOKEN",
      retryAfter: undefined,
    });
  });

  test("passes on retryAfter from a rate-limited response", async () => {
    const result = await request(
      () => Promise.reject(axiosError(429, { error: "Too many incorrect attempts", retryAfter: 42 })),
      "Fallback"
    );

    expect(result).toMatchObject({ ok: false, status: 429, retryAfter: 42 });
  });

  test("uses the fallback message when the server sends no error message", async () => {
    const result = await request(() => Promise.reject(axiosError(500, {})), "Fallback");

    expect(result).toMatchObject({ ok: false, error: "Fallback", status: 500 });
  });

  test("uses the network error's own message when there is no response", async () => {
    const error = new AxiosError("Network Error");

    const result = await request(() => Promise.reject(error), "Fallback");

    expect(result).toMatchObject({ ok: false, error: "Network Error", status: undefined });
  });

  test("uses the fallback message for an error that is not from axios", async () => {
    const result = await request(() => Promise.reject(new Error("boom")), "Fallback");

    expect(result).toEqual({ ok: false, error: "Fallback" });
  });
});
