const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

export function formatWaitTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  if (minutes === 0) return plural(remainder, "second");
  if (remainder === 0) return plural(minutes, "minute");
  return `${plural(minutes, "minute")} ${plural(remainder, "second")}`;
}
