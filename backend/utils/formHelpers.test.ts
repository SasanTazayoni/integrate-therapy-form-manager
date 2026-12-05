import { describe, test, expect } from "vitest";
import { type Form } from "@prisma/client";
import { getLatestForm, mapFormSafe, defaultUpdateFields } from "./formHelpers";

const formsMock = [
  {
    id: "f1",
    form_type: "YSQ",
    status: "submitted",
    submitted_at: new Date("2025-08-01T10:00:00Z"),
  },
  {
    id: "f2",
    form_type: "BECKS",
    status: "pending",
    submitted_at: null,
  },
  {
    id: "f3",
    form_type: "YSQ",
    status: "submitted",
    submitted_at: new Date("2025-08-10T10:00:00Z"),
  },
] as unknown as Form[];

describe("formHelpers", () => {
  describe("getLatestForm", () => {
    test("returns the latest form matching filter", () => {
      const latest = getLatestForm(formsMock, (f) => f.form_type === "YSQ");
      expect(latest!.id).toBe("f3");
    });

    test("returns undefined if no forms match filter", () => {
      const latest = getLatestForm(formsMock, (f) => f.form_type === "SMI");
      expect(latest).toBeUndefined();
    });

    test("returns latest form even when some submitted_at are missing", () => {
      const forms = [
        { id: "a", submitted_at: null, form_type: "YSQ" },
        { id: "b", submitted_at: new Date("2025-08-05T10:00:00Z"), form_type: "YSQ" },
        { id: "c", submitted_at: undefined, form_type: "YSQ" },
      ] as unknown as Form[];
      const latest = getLatestForm(forms, (f) => f.form_type === "YSQ");
      expect(latest!.id).toBe("b");
    });
  });

  describe("mapFormSafe", () => {
    test("maps a form without exposing its token hash", () => {
      const mapped = mapFormSafe(formsMock[0]);
      expect(mapped).toEqual({
        formType: "YSQ",
        status: "submitted",
        submittedAt: formsMock[0].submitted_at,
      });
    });

    test("returns defaults for null/undefined form", () => {
      const mappedNull = mapFormSafe(null);
      expect(mappedNull).toEqual({ formType: null, status: null, submittedAt: null });
      expect(mapFormSafe(undefined)).toEqual(mappedNull);
    });
  });

  describe("defaultUpdateFields", () => {
    test("returns fields with current date and defaults", () => {
      const fields = defaultUpdateFields();
      expect(fields).toHaveProperty("submitted_at");
      expect(fields).toHaveProperty("is_active", false);
      expect(fields).toHaveProperty("token_expires_at");
      expect(fields.submitted_at).toBeInstanceOf(Date);
      expect(fields.token_expires_at).toBeInstanceOf(Date);
    });
  });
});
