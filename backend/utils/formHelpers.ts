import { Form } from "../generated/prisma/client";

export const getLatestForm = <T extends { submitted_at: Date | null }>(
  forms: T[],
  filterFn: (f: T) => boolean
): T | undefined =>
  forms
    .filter(filterFn)
    .sort(
      (a, b) =>
        (b.submitted_at?.getTime() || 0) - (a.submitted_at?.getTime() || 0)
    )[0];

export const mapFormSafe = (form: Form | null | undefined) => ({
  formType: form?.form_type ?? null,
  status: form?.status ?? null,
  submittedAt: form?.submitted_at ?? null,
});
