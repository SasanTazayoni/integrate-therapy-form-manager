import { Form } from "@prisma/client";

export const getLatestForm = (
  forms: Form[],
  filterFn: (f: Form) => boolean
): Form | undefined =>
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

export const defaultUpdateFields = () => {
  const now = new Date();
  return {
    submitted_at: now,
    is_active: false,
    token_expires_at: now,
  };
};
