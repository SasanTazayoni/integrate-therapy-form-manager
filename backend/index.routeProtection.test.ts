import { describe, test, expect, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import type { Request, Response, Router } from "express";
import app from "./index";
import authRoutes from "./routes/authBackend";
import clientRoutes from "./routes/clientsBackend";
import formRoutes from "./routes/formsBackend";

const SECRET = vi.hoisted(() => {
  process.env.JWT_SECRET = "route-protection-secret";
  return process.env.JWT_SECRET;
});

const stubHandlers = vi.hoisted(() => (module: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(module).map(([name, value]) => [
      name,
      typeof value === "function"
        ? (_req: Request, res: Response) => {
            res.status(200).json({ reached: name });
          }
        : value,
    ])
  )
);

vi.mock("./controllers/authController", async (importOriginal) => stubHandlers(await importOriginal()));
vi.mock("./controllers/clientsController", async (importOriginal) => stubHandlers(await importOriginal()));
vi.mock("./controllers/formController", async (importOriginal) => stubHandlers(await importOriginal()));
vi.mock("./controllers/formSubmitHandlers", async (importOriginal) => stubHandlers(await importOriginal()));

vi.mock("./utils/revokedSessions", () => ({
  isSessionRevoked: vi.fn(async (jti: string) => jti === "revoked-session"),
}));

const MOUNTS = new Map<unknown, string>([
  [authRoutes, "/auth"],
  [clientRoutes, "/clients"],
  [formRoutes, "/forms"],
]);

const PUBLIC_ROUTES = [
  "POST /auth/login",
  "GET /forms/validate-token",
  "POST /forms/submit/becks",
  "POST /forms/submit/burns",
  "POST /forms/submit/ysq",
  "POST /forms/submit/smi",
  "POST /forms/update-client-info",
];

type Layer = {
  name: string;
  handle: unknown;
  route?: { path: string; methods: Record<string, boolean> };
};

const stackOf = (router: unknown) => (router as { stack: Layer[] }).stack;

const mountedRouters = stackOf((app as unknown as { router: Router }).router)
  .filter((layer) => layer.name === "router")
  .map((layer) => layer.handle);

const allRoutes = [...MOUNTS].flatMap(([router, prefix]) =>
  stackOf(router).flatMap((layer) =>
    layer.route
      ? Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${prefix}${layer.route!.path}`)
      : []
  )
);

const protectedRoutes = allRoutes.filter((route) => !PUBLIC_ROUTES.includes(route));

const send = (route: string, token?: string) => {
  const [method, path] = route.split(" ") as [string, string];
  const url = path.replace(/:\w+/g, "test");
  const req = request(app)[method.toLowerCase() as "get" | "post" | "patch" | "delete"](url);
  return token === undefined ? req : req.set("Authorization", `Bearer ${token}`);
};

const sign = (jwtid: string, options: jwt.SignOptions = {}, secret = SECRET) =>
  jwt.sign({ authenticated: true }, secret, { jwtid, expiresIn: "1h", algorithm: "HS256", ...options });

const BAD_LOGINS: [string, string | undefined][] = [
  ["no login", undefined],
  ["a token signed with the wrong secret", sign("forged", {}, "not-the-real-secret")],
  ["an expired token", sign("expired", { expiresIn: -60 })],
  ["a token from a locked session", sign("revoked-session")],
];

describe("route protection", () => {
  test("every router the app mounts is checked here", () => {
    expect(mountedRouters).toHaveLength(MOUNTS.size);
    for (const router of mountedRouters) expect(MOUNTS.has(router)).toBe(true);
  });

  test("every public route still exists", () => {
    for (const route of PUBLIC_ROUTES) expect(allRoutes).toContain(route);
  });

  test("the therapist-only routes are the ones expected", () => {
    expect(protectedRoutes.sort()).toEqual(
      [
        "DELETE /clients/by-email",
        "GET /auth/client-ip",
        "GET /clients/form-status",
        "GET /forms/smi/all",
        "PATCH /clients/activate",
        "PATCH /clients/deactivate",
        "POST /auth/logout",
        "POST /clients/add",
        "POST /forms/revoke-token/:formType",
        "POST /forms/send-multiple",
        "POST /forms/send-token/:formType",
      ].sort()
    );
  });

  describe.each(protectedRoutes)("%s", (route) => {
    test.each(BAD_LOGINS)("refuses %s with 401 before reaching the handler", async (_, token) => {
      const res = await send(route, token);

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: "Unauthorised" });
    });

    test("lets a valid login through to the handler", async () => {
      const res = await send(route, sign("valid-session"));

      expect(res.status).toBe(200);
      expect(res.body.reached).toEqual(expect.any(String));
    });
  });

  test.each(PUBLIC_ROUTES)("%s works without a login, for clients filling in forms", async (route) => {
    const res = await send(route);

    expect(res.status).toBe(200);
    expect(res.body.reached).toEqual(expect.any(String));
  });
});
