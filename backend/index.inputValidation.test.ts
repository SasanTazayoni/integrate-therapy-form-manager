import { describe, test, expect, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./index";
import { EMAIL_REQUIRED, INVALID_EMAIL, INVALID_NAME, NAME_REQUIRED, NAME_TOO_LONG } from "./utils/clientInput";
import { INVALID_FORM_TYPE } from "./controllers/formController";

const SECRET = vi.hoisted(() => {
  process.env.JWT_SECRET = "input-validation-secret";
  return process.env.JWT_SECRET;
});

vi.mock("./utils/revokedSessions", () => ({ isSessionRevoked: vi.fn(async () => false) }));

const databaseUsed = vi.hoisted(() => vi.fn());
vi.mock("./prisma/client", () => ({
  default: new Proxy(
    {},
    {
      get: () => {
        databaseUsed();
        throw new Error("the database should not be reached");
      },
    }
  ),
}));

const token = jwt.sign({}, SECRET, { jwtid: "session", expiresIn: "1h", algorithm: "HS256" });
const asTherapist = (req: request.Test) => req.set("Authorization", `Bearer ${token}`);

describe("bad input gets a 400 before reaching the database", () => {
  test.each([
    ["POST /clients/add with a numeric email", () => asTherapist(request(app).post("/clients/add")).send({ email: 123 }), EMAIL_REQUIRED],
    ["POST /clients/add with a badly formed email", () => asTherapist(request(app).post("/clients/add")).send({ email: "nope" }), INVALID_EMAIL],
    ["POST /clients/add with an object as the name", () => asTherapist(request(app).post("/clients/add")).send({ email: "a@b.com", name: { x: 1 } }), INVALID_NAME],
    ["POST /clients/add with a 101-character name", () => asTherapist(request(app).post("/clients/add")).send({ email: "a@b.com", name: "a".repeat(101) }), NAME_TOO_LONG],
    ["POST /clients/add with a JSON array body", () => asTherapist(request(app).post("/clients/add")).send(["a@b.com"]), EMAIL_REQUIRED],
    ["GET /clients/form-status with the email given twice", () => asTherapist(request(app).get("/clients/form-status?email=a@b.com&email=c@d.com")), EMAIL_REQUIRED],
    ["DELETE /clients/by-email with a badly formed email", () => asTherapist(request(app).delete("/clients/by-email?email=nope")), INVALID_EMAIL],
    ["PATCH /clients/deactivate without an email", () => asTherapist(request(app).patch("/clients/deactivate")), EMAIL_REQUIRED],
    ["POST /forms/send-token with an unknown form type", () => asTherapist(request(app).post("/forms/send-token/PHQ9")).send({ email: "a@b.com" }), INVALID_FORM_TYPE],
    ["POST /forms/send-token with a numeric email", () => asTherapist(request(app).post("/forms/send-token/YSQ")).send({ email: 123 }), EMAIL_REQUIRED],
    ["POST /forms/revoke-token with a badly formed email", () => asTherapist(request(app).post("/forms/revoke-token/YSQ")).send({ email: "nope" }), INVALID_EMAIL],
    ["POST /forms/send-multiple with an array as the email", () => asTherapist(request(app).post("/forms/send-multiple")).send({ email: ["a@b.com"] }), EMAIL_REQUIRED],
    ["GET /forms/smi/all with a badly formed email", () => asTherapist(request(app).get("/forms/smi/all?email=nope")), INVALID_EMAIL],
    ["POST /forms/update-client-info with a numeric name", () => request(app).post("/forms/update-client-info").send({ token: "t", name: 123, dob: "1990-01-01" }), NAME_REQUIRED],
  ])("%s", async (_, send, message) => {
    const res = await send();

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
    expect(databaseUsed).not.toHaveBeenCalled();
  });
});
