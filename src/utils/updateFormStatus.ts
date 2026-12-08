import type { FormType } from "../constants/formTypes";
import type { ClientFormsStatus, FormStatus } from "../types/formStatusTypes";

export const updateFormStatus =
  (formType: FormType, changes: Partial<FormStatus>) =>
  (previous: ClientFormsStatus | null): ClientFormsStatus | null =>
    previous && {
      ...previous,
      forms: { ...previous.forms, [formType]: { ...previous.forms[formType], ...changes } },
    };
