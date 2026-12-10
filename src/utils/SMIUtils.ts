import { SMI_BOUNDARIES, SMI_LABELS, type SmiScoreKey } from "../../backend/data/smiModes";
export type BoundaryResult = {
  column: string | null;
  alignment: "left" | "center" | "right" | null;
};

export const SMI_COLUMNS = SMI_LABELS.slice(0, -1).map(
  (label, index) => `${label} - ${SMI_LABELS[index + 1]}`
);

const NO_RESULT: BoundaryResult = { column: null, alignment: null };

const alignmentWithin = (score: number, start: number, end: number): "left" | "center" | "right" => {
  const distanceToStart = Math.abs(score - start);
  const distanceToEnd = Math.abs(score - end);
  const distanceToMidpoint = Math.abs(score - (start + end) / 2);

  if (distanceToMidpoint <= Math.min(distanceToStart, distanceToEnd)) return "center";
  if (distanceToStart < distanceToEnd) return "left";
  return "right";
};

export function classifyBoundaryAndAlignment(
  score: number | undefined,
  categoryKey: SmiScoreKey
): BoundaryResult {
  if (score === undefined) return NO_RESULT;

  const boundaries = SMI_BOUNDARIES[categoryKey];

  for (const [index, start] of boundaries.entries()) {
    const end = boundaries[index + 1];
    const column = SMI_COLUMNS[index];
    if (end === undefined || column === undefined) break;
    if (score < Math.min(start, end) || score > Math.max(start, end)) continue;

    return { column, alignment: alignmentWithin(score, start, end) };
  }

  return NO_RESULT;
}
