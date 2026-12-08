export const YSQ_SCHEMAS = [
  "ed", // Emotional Deprivation
  "ab", // Abandonment
  "ma", // Mistrust/Abuse
  "si", // Social Isolation
  "ds", // Defectiveness
  "fa", // Failure
  "di", // Dependence
  "vu", // Vulnerability
  "eu", // Enmeshment
  "sb", // Subjugation
  "ss", // Self Sacrifice
  "ei", // Emotional Inhibition
  "us", // Unrelenting Standards
  "et", // Entitlement
  "is", // Insufficient Self Control
  "as", // Approval Seeking
  "np", // Negativity/Pessimism
  "pu", // Punitiveness
] as const;

export type YSQSchemaCode = (typeof YSQ_SCHEMAS)[number];
