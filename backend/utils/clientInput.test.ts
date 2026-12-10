import { describe, test, expect } from "vitest";
import {
  EMAIL_REQUIRED,
  INVALID_EMAIL,
  INVALID_NAME,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  NAME_REQUIRED,
  NAME_TOO_LONG,
  optionalName,
  requireEmail,
  requireName,
} from "./clientInput";
import { BadRequestError } from "./httpErrors";

const errorFrom = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error as BadRequestError;
  }
  throw new Error("expected an error");
};

describe("requireEmail", () => {
  test("returns the email trimmed and in lower case", () => {
    expect(requireEmail("  Jane.Doe@Example.COM ")).toBe("jane.doe@example.com");
  });

  test.each([undefined, null, "", "   ", 123, true, ["a@b.com"], { email: "a@b.com" }])(
    "refuses %j as missing, with a 400",
    (value) => {
      const error = errorFrom(() => requireEmail(value));
      expect(error).toBeInstanceOf(BadRequestError);
      expect(error.status).toBe(400);
      expect(error.message).toBe(EMAIL_REQUIRED);
    }
  );

  test.each(["plainaddress", "no-at.example.com", "a@b", "a b@example.com", "a@@example.com", "@example.com"])(
    "refuses the badly formed email %j",
    (value) => {
      expect(errorFrom(() => requireEmail(value)).message).toBe(INVALID_EMAIL);
    }
  );

  test("refuses an email longer than an email address can be", () => {
    const long = `${"a".repeat(MAX_EMAIL_LENGTH)}@example.com`;
    expect(errorFrom(() => requireEmail(long)).message).toBe(INVALID_EMAIL);
  });
});

describe("requireName", () => {
  test("returns the name trimmed", () => {
    expect(requireName("  Jane Doe ")).toBe("Jane Doe");
  });

  test.each([undefined, null, "", "   ", 42, { first: "Jane" }])("refuses %j as missing", (value) => {
    expect(errorFrom(() => requireName(value)).message).toBe(NAME_REQUIRED);
  });

  test("accepts exactly the maximum length and refuses one more", () => {
    expect(requireName("a".repeat(MAX_NAME_LENGTH))).toHaveLength(MAX_NAME_LENGTH);
    expect(errorFrom(() => requireName("a".repeat(MAX_NAME_LENGTH + 1))).message).toBe(NAME_TOO_LONG);
  });
});

describe("optionalName", () => {
  test.each([undefined, null, "", "   "])("treats %j as no name", (value) => {
    expect(optionalName(value)).toBeNull();
  });

  test("returns a given name trimmed", () => {
    expect(optionalName("  Jane ")).toBe("Jane");
  });

  test.each([42, true, { first: "Jane" }, ["Jane"]])("refuses %j because it is not text", (value) => {
    expect(errorFrom(() => optionalName(value)).message).toBe(INVALID_NAME);
  });

  test("refuses a name over the maximum length", () => {
    expect(errorFrom(() => optionalName("a".repeat(MAX_NAME_LENGTH + 1))).message).toBe(NAME_TOO_LONG);
  });
});
