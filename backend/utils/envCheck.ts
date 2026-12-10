import cron from "node-cron";
import { parseTrustProxyHops } from "./trustProxy";
import { isProduction } from "./environment";

export const MIN_JWT_SECRET_LENGTH = 32;
export const MIN_THERAPIST_PASSWORD_LENGTH = 16;

const REQUIRED = [
  "DATABASE_URL",
  "JWT_SECRET",
  "THERAPIST_USERNAME",
  "THERAPIST_PASSWORD",
  "RESEND_API_KEY",
  "FROM_EMAIL",
] as const;

export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function findEnvProblems(env: NodeJS.ProcessEnv = process.env): string[] {
  const production = isProduction(env);
  const problems: string[] = [];

  for (const name of REQUIRED) {
    if (!env[name]?.trim()) problems.push(`${name} is not set`);
  }

  const frontendUrl = env.FRONTEND_BASE_URL?.trim();
  if (!frontendUrl) {
    if (production) problems.push("FRONTEND_BASE_URL is not set");
  } else if (!isHttpUrl(frontendUrl)) {
    problems.push("FRONTEND_BASE_URL is not a valid http(s) URL");
  }

  if (production) {
    const jwtSecret = env.JWT_SECRET?.trim();
    if (jwtSecret && jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
      problems.push(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters`);
    }
    const password = env.THERAPIST_PASSWORD;
    if (password?.trim() && password.length < MIN_THERAPIST_PASSWORD_LENGTH) {
      problems.push(`THERAPIST_PASSWORD must be at least ${MIN_THERAPIST_PASSWORD_LENGTH} characters`);
    }
  }

  try {
    parseTrustProxyHops(env.TRUST_PROXY_HOPS);
  } catch (error) {
    problems.push((error as Error).message);
  }

  const cronEnabled = env.CRON_ENABLED;
  if (cronEnabled !== undefined && cronEnabled !== "" && cronEnabled !== "true" && cronEnabled !== "false") {
    problems.push("CRON_ENABLED must be true or false");
  }

  const cronSchedule = env.CRON_SCHEDULE;
  if (cronSchedule && !cron.validate(cronSchedule)) {
    problems.push("CRON_SCHEDULE is not a valid cron expression");
  }

  return problems;
}

export function assertValidEnv(env: NodeJS.ProcessEnv = process.env): void {
  const problems = findEnvProblems(env);
  if (problems.length > 0) {
    throw new Error(`Invalid environment configuration:\n- ${problems.join("\n- ")}`);
  }
}
