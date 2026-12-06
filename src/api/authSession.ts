export const TOKEN_KEY = "integrateTherapyToken";
export const SESSION_EXPIRED_EVENT = "integrateTherapy:sessionExpired";
export const SESSION_LOCKED_EVENT = "integrateTherapy:sessionLocked";
export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Please log in again.";

export const getToken = (): string | null => sessionStorage.getItem(TOKEN_KEY);

export const saveToken = (token: string): void =>
  sessionStorage.setItem(TOKEN_KEY, token);

export const clearToken = (): void => sessionStorage.removeItem(TOKEN_KEY);

export function getTokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const { exp } = JSON.parse(json) as { exp?: unknown };
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function hasValidSession(now: number = Date.now()): boolean {
  const token = getToken();
  if (!token) return false;
  const expiry = getTokenExpiry(token);
  return expiry !== null && expiry > now;
}

export function expireSession(): void {
  clearToken();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function lockSession(): void {
  clearToken();
  window.dispatchEvent(new Event(SESSION_LOCKED_EVENT));
}
