import type { FormType } from "../../backend/data/formTypes";
import type { ClientFormsStatus, FormProgress } from "../../backend/data/apiTypes";

export const updateFormStatus =
  (formType: FormType, changes: Partial<FormProgress>) =>
  (previous: ClientFormsStatus | null): ClientFormsStatus | null =>
    previous && {
      ...previous,
      forms: { ...previous.forms, [formType]: { ...previous.forms[formType], ...changes } },
    };
