const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalDevOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && LOCAL_HOSTNAMES.has(url.hostname) && url.origin === origin;
  } catch {
    return false;
  }
}

export function isAllowedOrigin(
  origin: string,
  frontendUrl: string,
  isDevelopment: boolean
): boolean {
  if (origin === frontendUrl) return true;
  return isDevelopment && isLocalDevOrigin(origin);
}

export function originNotAllowedError(): Error & { status: number } {
  return Object.assign(new Error("Origin not allowed"), { status: 403 });
}
