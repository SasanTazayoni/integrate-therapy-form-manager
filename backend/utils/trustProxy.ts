export const DEFAULT_TRUST_PROXY_HOPS = 1;

export function parseTrustProxyHops(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return DEFAULT_TRUST_PROXY_HOPS;
  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error(`TRUST_PROXY_HOPS must be a whole number of 0 or more, got "${value}"`);
  }
  return hops;
}
