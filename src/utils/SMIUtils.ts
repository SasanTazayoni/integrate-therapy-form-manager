import { SMI_BOUNDARIES, SMI_LABELS, type SmiScoreKey } from "../../backend/data/smiModes";
import { classifyScore } from "../../backend/utils/classifyScore";

export { classifyScore };

export type BoundaryResult = {
  column: string | null;
  alignment: "left" | "center" | "right" | null;
};

export const SMI_COLUMNS = SMI_LABELS.slice(0, -1).map(
  (label, index) => `${label} - ${SMI_LABELS[index + 1]}`
);

const NO_RESULT: BoundaryResult = { column: null, alignment: null };

export function classifyBoundaryAndAlignment(
  scoreStr: string | null | undefined,
  categoryKey: SmiScoreKey
): BoundaryResult {
  if (!scoreStr) return NO_RESULT;

  const score = parseFloat(scoreStr);
  if (Number.isNaN(score)) return NO_RESULT;

  const boundaries = SMI_BOUNDARIES[categoryKey];

  for (const [index, start] of boundaries.entries()) {
    const end = boundaries[index + 1];
    const column = SMI_COLUMNS[index];
    if (end === undefined || column === undefined) break;
    if (score < Math.min(start, end) || score > Math.max(start, end)) continue;

    const distanceToStart = Math.abs(score - start);
    const distanceToEnd = Math.abs(score - end);
    const distanceToMidpoint = Math.abs(score - (start + end) / 2);

    const alignment =
      distanceToMidpoint <= Math.min(distanceToStart, distanceToEnd)
        ? "center"
        : distanceToStart < distanceToEnd
          ? "left"
          : "right";
    return { column, alignment };
  }

  return NO_RESULT;
}
