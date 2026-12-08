const DISPLAY: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" };

const toDate = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value?: string | Date | null): string =>
  toDate(value)?.toLocaleDateString(undefined, DISPLAY) ?? "";

export const formatDateOnly = (value?: string | Date | null): string =>
  toDate(value)?.toLocaleDateString(undefined, { ...DISPLAY, timeZone: "UTC" }) ?? "";
