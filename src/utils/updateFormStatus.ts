import type { FormType } from "../constants/formTypes";
import type { ClientFormsStatus, FormStatus } from "../types/formStatusTypes";

export const updateFormStatus =
  (formType: FormType, changes: Partial<FormStatus>) =>
  (prev: ClientFormsStatus | null): ClientFormsStatus | null =>
    prev && {
      ...prev,
      forms: { ...prev.forms, [formType]: { ...prev.forms[formType], ...changes } },
    };
