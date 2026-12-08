import { smiBoundaries, categoryKeyMap } from "../data/SMIBoundaries";
import { classifyScore } from "./SMIUtils";

export const shouldHighlight = (rating: string) =>
  ["high", "very high"].some((level) => rating.toLowerCase().includes(level));

export type HighlightLevel = "none" | "highlight" | "severe";

export const getHighlightLevel = (rating: string): HighlightLevel => {
  if (rating.toLowerCase().includes("severe")) return "severe";
  if (shouldHighlight(rating)) return "highlight";
  return "none";
};

export const getCellData = (
  mode: string,
  smiScores: Record<string, string | null>
) => {
  const key = categoryKeyMap[mode];
  const boundaries = key ? smiBoundaries[key] : undefined;
  if (!key || !boundaries) return null;

  const rawScoreValue = smiScores?.[key];
  if (!rawScoreValue) return null;

  const score = parseFloat(rawScoreValue);
  if (Number.isNaN(score)) return null;

  const rating = classifyScore(score, boundaries);
  const highlightLevel = getHighlightLevel(rating);

  return { score, rating, display: `${score} (${rating})`, highlightLevel };
};
