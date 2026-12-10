export const EARLIEST_DOB = "1900-01-01";
export const INVALID_DOB = "Please enter a valid date of birth";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

export function parseDateOfBirth(input: unknown, today = new Date()): Date | null {
  if (typeof input !== "string" || !ISO_DATE.test(input)) return null;

  const date = new Date(`${input}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input) return null;

  const todayIso = today.toISOString().slice(0, 10);
  if (input < EARLIEST_DOB || input > todayIso) return null;

  return date;
}
