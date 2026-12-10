import { describe, test, expect } from "vitest";
import { bodyFields } from "./requestBody";

describe("bodyFields", () => {
  test("returns a JSON object body as it is", () => {
    const body = { email: "a@b.com" };
    expect(bodyFields(body)).toBe(body);
  });

  test.each([undefined, null, "text", 42, ["a@b.com"]])("treats a %j body as having no fields", (body) => {
    expect(bodyFields(body)).toEqual({});
  });
});
