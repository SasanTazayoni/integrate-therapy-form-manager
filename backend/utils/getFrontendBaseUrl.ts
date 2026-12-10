export const LOCALHOST_FALLBACK = "http://localhost:5173";

export function getFrontendBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const configuredUrl = env.FRONTEND_BASE_URL?.trim();
  return configuredUrl ? new URL(configuredUrl).origin : LOCALHOST_FALLBACK;
}
