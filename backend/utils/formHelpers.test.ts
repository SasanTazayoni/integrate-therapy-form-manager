import { describe, test, expect } from "vitest";
import { type Form } from "../generated/prisma/client";
import { mapFormSafe } from "./formHelpers";

const formsMock = [
  {
    id: "f1",
    form_type: "YSQ",
    status: "submitted",
    submitted_at: new Date("2025-08-01T10:00:00Z"),
  },
] as unknown as Form[];

describe("formHelpers", () => {
  describe("mapFormSafe", () => {
    test("maps a form without exposing its token hash", () => {
      const mapped = mapFormSafe(formsMock[0]);
      expect(mapped).toEqual({
        formType: "YSQ",
        status: "submitted",
        submittedAt: formsMock[0]!.submitted_at,
      });
    });

    test("returns defaults for null/undefined form", () => {
      const mappedNull = mapFormSafe(null);
      expect(mappedNull).toEqual({ formType: null, status: null, submittedAt: null });
      expect(mapFormSafe(undefined)).toEqual(mappedNull);
    });
  });
});
