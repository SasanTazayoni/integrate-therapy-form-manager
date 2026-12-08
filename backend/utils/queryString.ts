export const queryString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;
