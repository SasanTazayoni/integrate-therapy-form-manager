import { describe, test, expect, expectTypeOf } from "vitest";
import { FormType as PrismaFormType } from "../generated/prisma/enums";
import { FORM_TITLES, FORM_TYPES, isFormType, isRepeatable, REPEATABLE_FORM_TYPES, type FormType } from "./formTypes";

describe("FORM_TYPES", () => {
  test("lists exactly the form types in the database enum", () => {
    expect([...FORM_TYPES].sort()).toEqual(Object.values(PrismaFormType).sort());
  });

  test("has the same type as the database enum", () => {
    expectTypeOf<FormType>().toEqualTypeOf<PrismaFormType>();
  });

  test("has a title for every form type", () => {
    expect(Object.keys(FORM_TITLES).sort()).toEqual([...FORM_TYPES].sort());
  });
});

describe("isFormType", () => {
  test.each(FORM_TYPES)("accepts %s", (type) => {
    expect(isFormType(type)).toBe(true);
  });

  test.each(["ysq", "PHQ9", "", undefined, 1, ["YSQ"]])("refuses %j", (value) => {
    expect(isFormType(value)).toBe(false);
  });
});

describe("repeatable form types", () => {
  test("only the SMI can be sent again after it has been submitted", () => {
    expect(REPEATABLE_FORM_TYPES).toEqual(["SMI"]);
    expect(FORM_TYPES.filter(isRepeatable)).toEqual(["SMI"]);
  });
});
