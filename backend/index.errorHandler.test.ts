import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./index";

const SECRET = vi.hoisted(() => {
  process.env.JWT_SECRET = "error-handler-secret";
  return process.env.JWT_SECRET;
});

const failure = vi.hoisted(() => ({ error: undefined as unknown }));

vi.mock("./utils/revokedSessions", () => ({
  isSessionRevoked: vi.fn(async () => {
    if (failure.error !== undefined) throw failure.error;
    return false;
  }),
}));

const token = jwt.sign({}, SECRET, { jwtid: "session", expiresIn: "1h", algorithm: "HS256" });

const failWith = (error: unknown) => {
  failure.error = error;
  return request(app).get("/clients/form-status").set("Authorization", `Bearer ${token}`);
};

const httpError = (status: unknown, message = "") => Object.assign(new Error(message), { status });

beforeEach(() => {
  failure.error = undefined;
});

describe("error handler", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  test("hides the details of an unexpected error behind a generic 500", async () => {
    const res = await failWith(new Error("connection string postgres://secret"));

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });

  test("passes on the status and message of an HTTP error", async () => {
    const res = await failWith(httpError(503, "Try again later"));

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "Try again later" });
  });

  test("uses a generic message for an HTTP error without one", async () => {
    const res = await failWith(httpError(409));

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Request failed" });
  });

  test.each([
    ["a success status", 200],
    ["a status above 599", 600],
    ["a non-numeric status", "bad"],
    ["a fractional status", 404.5],
  ])("treats an error with %s as a 500", async (_, status) => {
    const res = await failWith(httpError(status, "should not be shown"));

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });

  test("copes with something thrown that is not an Error", async () => {
    const res = await failWith("plain string");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });

  test("answers malformed JSON with 400, not 500", async () => {
    const res = await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.body.error).not.toBe("Internal server error");
  });

  test("in production, logs only the message with a request ID, never the stack", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await failWith(new Error("db down"));

    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/^\[[0-9a-f-]{36}\]$/), "db down");
  });

  test("in production, logs a thrown non-Error as it is", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await failWith("plain string");

    expect(console.error).toHaveBeenCalledWith(expect.any(String), "plain string");
  });

  test("in development, logs the whole error", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const error = new Error("db down");

    await failWith(error);

    expect(console.error).toHaveBeenCalledWith(expect.any(String), error);
  });
});

describe("unknown API routes", () => {
  test("an unknown /forms route is a JSON 404", async () => {
    const res = await request(app).get("/forms/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route not found" });
  });

  test.each([
    ["an unknown /auth route", "/auth/does-not-exist"],
    ["an unknown top-level path", "/does-not-exist"],
    ["the root path", "/"],
  ])("%s is a JSON 404, not an HTML page", async (_, path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: "Route not found" });
  });

  test("a wrong method on a real route is a JSON 404 too", async () => {
    const res = await request(app).get("/auth/login");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route not found" });
  });

  test("an unknown /clients route is a JSON 404 once logged in", async () => {
    const res = await request(app).get("/clients/does-not-exist").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route not found" });
  });
});
