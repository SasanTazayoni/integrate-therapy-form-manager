import { labels } from "../data/SMIBoundariesBackend";

export function classifyScore(score: number, boundaries: number[]): string {
  let closestIndex = 0;
  let smallestDiff = Infinity;
  boundaries.forEach((boundary, index) => {
    const distance = Math.abs(score - boundary);
    if (distance < smallestDiff) {
      smallestDiff = distance;
      closestIndex = index;
    }
  });
  const label = labels[closestIndex];
  if (label === undefined) {
    throw new Error(`No SMI label for boundary ${closestIndex}; there are only ${labels.length} labels`);
  }
  return label;
}
