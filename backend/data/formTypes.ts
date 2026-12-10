export const FORM_TYPES = ["YSQ", "SMI", "BECKS", "BURNS"] as const;
export type FormType = (typeof FORM_TYPES)[number];

export const isFormType = (value: unknown): value is FormType =>
  (FORM_TYPES as readonly unknown[]).includes(value);

export const REPEATABLE_FORM_TYPES: FormType[] = ["SMI"];

export const isRepeatable = (formType: FormType): boolean => REPEATABLE_FORM_TYPES.includes(formType);

export const FORM_TITLES: Record<FormType, string> = {
  YSQ: "Young Schema Questionnaire (YSQ)",
  SMI: "Schema Mode Inventory (SMI)",
  BECKS: "Beck Depression Inventory (BDI)",
  BURNS: "Burns Anxiety Inventory (BAI)",
};
