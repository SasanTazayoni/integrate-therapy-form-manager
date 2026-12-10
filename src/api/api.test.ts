import { beforeEach, afterEach, describe, expect, test, vi } from "vitest";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "./authSession";

describe("api.ts baseURL", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    sessionStorage.clear();
  });

  test("uses VITE_API_URL when defined", async () => {
    vi.stubEnv("VITE_API_URL", "https://example.com/api");
    const { default: api } = await import("./api");
    expect(api.defaults.baseURL).toBe("https://example.com/api");
  });

  test("falls back to '/' when VITE_API_URL is not set", async () => {
    vi.stubEnv("VITE_API_URL", "");
    const { default: api } = await import("./api");
    expect(api.defaults.baseURL).toBe("/");
  });
});

type InterceptorFulfilled = (config: { headers: Record<string, string> }) => {
  headers: Record<string, string>;
};
type InterceptorRejected = (error: unknown) => Promise<never>;
type Interceptors = {
  interceptors: {
    request: { handlers: Array<{ fulfilled: InterceptorFulfilled }> };
    response: { handlers: Array<{ rejected: InterceptorRejected }> };
  };
};

function getInterceptor(api: unknown): InterceptorFulfilled {
  return (api as Interceptors).interceptors.request.handlers[0]!.fulfilled;
}

function getErrorHandler(api: unknown): InterceptorRejected {
  return (api as Interceptors).interceptors.response.handlers[0]!.rejected;
}

describe("api.ts request interceptor", () => {
  beforeEach(() => {
    vi.resetModules();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    sessionStorage.clear();
  });

  test("adds Authorization header when token is in sessionStorage", async () => {
    sessionStorage.setItem(TOKEN_KEY, "test.jwt.token");
    const { default: api } = await import("./api");

    const fulfilled = getInterceptor(api);
    const config = fulfilled({ headers: {} });

    expect(config.headers.Authorization).toBe("Bearer test.jwt.token");
  });

  test("does not add Authorization header when no token in sessionStorage", async () => {
    const { default: api } = await import("./api");

    const fulfilled = getInterceptor(api);
    const config = fulfilled({ headers: {} });

    expect(config.headers.Authorization).toBeUndefined();
  });
});

describe("api.ts response error handler", () => {
  const listener = vi.fn();

  const axiosError = (status: number, url: string, withToken: boolean) => {
    const headers = new AxiosHeaders();
    if (withToken) headers.set("Authorization", "Bearer old.jwt.token");
    const config = { url, headers } as InternalAxiosRequestConfig;
    return new AxiosError("Request failed", String(status), config, null, {
      status,
      statusText: "",
      headers: {},
      config,
      data: {},
    });
  };

  beforeEach(() => {
    vi.resetModules();
    sessionStorage.setItem(TOKEN_KEY, "old.jwt.token");
    listener.mockClear();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  afterEach(() => {
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
    sessionStorage.clear();
  });

  test("expires the session when an authenticated request gets a 401", async () => {
    const { default: api } = await import("./api");
    const error = axiosError(401, "/clients/forms-status", true);

    await expect(getErrorHandler(api)(error)).rejects.toBe(error);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  test("does not expire the session for a failed login", async () => {
    const { default: api, LOGIN_PATH } = await import("./api");

    await expect(getErrorHandler(api)(axiosError(401, LOGIN_PATH, true))).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("old.jwt.token");
  });

  test("does not expire the session when revoking an old token on lock is refused", async () => {
    const { default: api, LOGOUT_PATH } = await import("./api");
    sessionStorage.setItem(TOKEN_KEY, "new.jwt.token");

    await expect(getErrorHandler(api)(axiosError(401, LOGOUT_PATH, true))).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("new.jwt.token");
  });

  test("does not expire the session for a 401 on a request sent without a token", async () => {
    const { default: api } = await import("./api");

    await expect(getErrorHandler(api)(axiosError(401, "/forms/validate-token", false))).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
  });

  test("passes other errors through without expiring the session", async () => {
    const { default: api } = await import("./api");

    await expect(getErrorHandler(api)(axiosError(500, "/clients/forms-status", true))).rejects.toBeDefined();
    await expect(getErrorHandler(api)(new Error("Network Error"))).rejects.toThrow("Network Error");

    expect(listener).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("old.jwt.token");
  });
});
