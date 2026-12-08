import { smiBoundaries, BoundaryResult } from "../data/SMIBoundaries";
import { classifyScore } from "../../backend/utils/classifyScore";

export { classifyScore };

const COLUMNS = [
  "Very Low - Average",
  "Average - Moderate",
  "Moderate - High",
  "High - Very High",
  "Very High - Severe",
];

const NO_RESULT: BoundaryResult = { column: null, alignment: null };

export function classifyBoundaryAndAlignment(
  scoreStr: string | null | undefined,
  categoryKey?: string
): BoundaryResult {
  if (!scoreStr || !categoryKey) return NO_RESULT;

  const score = parseFloat(scoreStr);
  if (Number.isNaN(score)) return NO_RESULT;

  const boundaries = smiBoundaries[categoryKey];
  if (!boundaries) return NO_RESULT;

  for (const [index, start] of boundaries.entries()) {
    const end = boundaries[index + 1];
    const column = COLUMNS[index];
    if (end === undefined || column === undefined) break;
    if (score < Math.min(start, end) || score > Math.max(start, end)) continue;

    const dStart = Math.abs(score - start);
    const distanceToEnd = Math.abs(score - end);
    const distanceToMidpoint = Math.abs(score - (start + end) / 2);

    const alignment =
      distanceToMidpoint <= Math.min(dStart, distanceToEnd) ? "center" : dStart < distanceToEnd ? "left" : "right";
    return { column, alignment };
  }

  return NO_RESULT;
}
