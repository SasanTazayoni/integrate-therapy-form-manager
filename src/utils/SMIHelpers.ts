import { SMI_MODE_NAMES, isReversedSmiScale, type SmiScoreKey } from "../../backend/data/smiModes";
import type { SmiSubmission } from "../../backend/data/apiTypes";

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

export const getCellData = (key: SmiScoreKey, smi: SmiSubmission | null) => {
  const entry = smi?.scores[key];
  if (!entry) return null;

  return { display: `${entry.score} (${entry.label})`, highlightLevel: getHighlightLevel(entry.label) };
};
