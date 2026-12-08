export function parseScore(rawScore: string | null): {
  score: number | null;
  label: string;
} {
  if (!rawScore) return { score: null, label: "" };

  const match = rawScore.match(/^(\d+)[\s-]*(.*)$/);
  if (!match) return { score: null, label: rawScore };

  const score = parseInt(rawScore, 10);
  const label = match[2]?.trim() || "";

  return { score, label };
}
