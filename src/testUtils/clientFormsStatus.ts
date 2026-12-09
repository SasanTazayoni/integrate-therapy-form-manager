import type { ClientFormsStatus, FormProgress } from "../../backend/data/apiTypes";
import { FORM_TYPES, type FormType } from "../../backend/data/formTypes";

export const formProgress = (overrides: Partial<FormProgress> = {}): FormProgress => ({
  activeToken: false,
  submitted: false,
  submittedAt: null,
  tokenSentAt: null,
  tokenExpiresAt: null,
  revokedAt: null,
  ...overrides,
});

export const formsWith = (
  overrides: Partial<Record<FormType, Partial<FormProgress>>> = {}
): Record<FormType, FormProgress> => {
  const forms = {} as Record<FormType, FormProgress>;
  for (const type of FORM_TYPES) forms[type] = formProgress(overrides[type]);
  return forms;
};

export const clientFormsStatus = (overrides: Partial<ClientFormsStatus> = {}): ClientFormsStatus => ({
  clientName: null,
  clientDob: null,
  inactive: false,
  forms: formsWith(),
  formsCompleted: 0,
  scores: { bdi: null, bai: null, ysq: null, smi: null },
  ...overrides,
});
