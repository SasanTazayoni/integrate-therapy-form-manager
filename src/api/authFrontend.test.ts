import { describe, test, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import api from "./api";
import { lockAndLogout, login } from "./authFrontend";
import { SESSION_LOCKED_EVENT, TOKEN_KEY } from "./authSession";

vi.mock("./api", () => ({
  LOGIN_PATH: "/auth/login",
  LOGOUT_PATH: "/auth/logout",
  default: {
    post: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
    },
  },
}));

const mockedApi = api as unknown as {
  post: Mock;
};

function makeAxiosError(status: number, data?: unknown): AxiosError {
  const error = new AxiosError("Request failed");
  error.response = { status, data } as unknown as AxiosResponse;
  return error;
}

describe("login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  test("returns ok: true and stores token when the request succeeds", async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { token: "jwt.token.here" } });

    const result = await login("admin", "secret");

    expect(mockedApi.post).toHaveBeenCalledWith("/auth/login", {
      username: "admin",
      password: "secret",
    });
    expect(result).toEqual({ ok: true });
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("jwt.token.here");
  });

  test("returns ok: false with error and retryAfter on a 429 response", async () => {
    mockedApi.post.mockRejectedValueOnce(
      makeAxiosError(429, { error: "Too many incorrect attempts", retryAfter: 42 })
    );

    const result = await login("admin", "wrong");

    expect(result).toEqual({
      ok: false,
      error: "Too many incorrect attempts",
      retryAfter: 42,
    });
  });

  test("returns ok: false with 'Invalid credentials' on a 401 response", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError(401));

    const result = await login("admin", "wrong");

    expect(result).toEqual({ ok: false, error: "Invalid credentials" });
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  test("returns ok: false with network error message on a non-401 Axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError(500));

    const result = await login("admin", "secret");

    expect(result).toEqual({ ok: false, error: "Network error. Please try again." });
  });

  test("returns ok: false with network error message on a non-Axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Connection refused"));

    const result = await login("admin", "secret");

    expect(result).toEqual({ ok: false, error: "Network error. Please try again." });
  });
});

describe("lockAndLogout", () => {
  const listener = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    window.addEventListener(SESSION_LOCKED_EVENT, listener);
  });

  afterEach(() => {
    window.removeEventListener(SESSION_LOCKED_EVENT, listener);
  });

  test("locks straight away, then asks the server to revoke the token that was in use", async () => {
    sessionStorage.setItem(TOKEN_KEY, "current.jwt.token");
    let resolvePost!: () => void;
    mockedApi.post.mockReturnValueOnce(new Promise((resolve) => (resolvePost = () => resolve({ data: null }))));

    const pending = lockAndLogout();

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/logout", null, {
      headers: { Authorization: "Bearer current.jwt.token" },
    });

    resolvePost();
    await pending;
  });

  test("still locks when the server cannot be reached", async () => {
    sessionStorage.setItem(TOKEN_KEY, "current.jwt.token");
    mockedApi.post.mockRejectedValueOnce(makeAxiosError(503));

    await expect(lockAndLogout()).resolves.toBeUndefined();

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("locks without contacting the server when there is no token", async () => {
    await lockAndLogout();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(mockedApi.post).not.toHaveBeenCalled();
  });
});
