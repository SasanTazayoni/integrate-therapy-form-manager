import {
  SMI_BOUNDARIES,
  SMI_MODE_NAMES,
  isReversedSmiScale,
  type SmiScoreKey,
} from "../../backend/data/smiModes";
import { classifyScore } from "./SMIUtils";

export const shouldHighlight = (rating: string) =>
  ["high", "very high"].some((level) => rating.toLowerCase().includes(level));

export type HighlightLevel = "none" | "highlight" | "severe";

export const getHighlightLevel = (rating: string): HighlightLevel => {
  if (rating.toLowerCase().includes("severe")) return "severe";
  if (shouldHighlight(rating)) return "highlight";
  return "none";
};

export const smiModeLabel = (key: SmiScoreKey) =>
  isReversedSmiScale(key) ? `${SMI_MODE_NAMES[key]} *` : SMI_MODE_NAMES[key];

export const getCellData = (
  key: SmiScoreKey,
  smiScores: Record<string, string | null>
) => {
  const rawScoreValue = smiScores[key];
  if (!rawScoreValue) return null;

  const score = parseFloat(rawScoreValue);
  if (Number.isNaN(score)) return null;

  const rating = classifyScore(score, SMI_BOUNDARIES[key]);
  const highlightLevel = getHighlightLevel(rating);

  return { score, rating, display: `${score} (${rating})`, highlightLevel };
};
