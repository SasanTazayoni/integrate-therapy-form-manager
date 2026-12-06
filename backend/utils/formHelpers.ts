import { Form } from "../generated/prisma/client";

export const mapFormSafe = (form: Form | null | undefined) => ({
  formType: form?.form_type ?? null,
  status: form?.status ?? null,
  submittedAt: form?.submitted_at ?? null,
});
