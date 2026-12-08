import type { AxiosError } from "axios";

export function getErrorDisplay(
  error: AxiosError<{ error?: string }>,
  fallbackMessage = "Something went wrong"
): string {
  return (
    error?.response?.data?.error ||
    (!error?.response ? error?.message : null) ||
    fallbackMessage
  );
}
