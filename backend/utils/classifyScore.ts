import { SMI_LABELS } from "../data/smiModes";

export function classifyScore(score: number, boundaries: readonly number[]): string {
  let closestIndex = 0;
  let smallestDiff = Infinity;
  boundaries.forEach((boundary, index) => {
    const distance = Math.abs(score - boundary);
    if (distance < smallestDiff) {
      smallestDiff = distance;
      closestIndex = index;
    }
  });
  const label = SMI_LABELS[closestIndex];
  if (label === undefined) {
    throw new Error(`No SMI label for boundary ${closestIndex}; there are only ${SMI_LABELS.length} labels`);
  }
  return label;
}
