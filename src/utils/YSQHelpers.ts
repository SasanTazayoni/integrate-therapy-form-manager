import { Item } from "../data/YSQCommon";
import type { YSQSchemaCode } from "../../backend/data/ysqSchemaCodes";
import type { YsqScores } from "../../backend/data/apiTypes";

export type HighlightLevel = "none" | "highlight" | "severe";

export type YSQSchema = { key: string; label: string; data: Item[] };

export type YSQCellData = {
  score: number;
  rating: string;
  display: string;
  highlightLevel: HighlightLevel;
};

export const shouldHighlight = (rating: string): boolean =>
  ["high", "very high"].some((level) => rating.toLowerCase().includes(level));

export const getHighlightLevel = (rating: string): HighlightLevel => {
  if (rating.toLowerCase().includes("severe")) return "severe";
  if (shouldHighlight(rating)) return "highlight";
  return "none";
};

export type SelectedColumn = "raw" | "456" | null;

export type YSQTableSchema = { name: string; code: YSQSchemaCode; max: number };

export const headerTextClass = (
  column: "raw" | "456",
  selectedColumn: SelectedColumn
): string => (selectedColumn === column ? "text-gray-900" : "text-gray-500");

export const cellTextClass = (
  column: "raw" | "456",
  selectedColumn: SelectedColumn
): string => (selectedColumn === column ? "text-gray-900" : "text-gray-300");

export const getSchemaRowScores = (
  code: YSQSchemaCode,
  selectedColumn: SelectedColumn,
  ysq: YsqScores | null | undefined
) => {
  const score456 = ysq?.score456[code];
  const rating = selectedColumn && score456 ? score456.label : "";

  return {
    rawScore: ysq?.raw[code],
    score456: score456?.score,
    rating,
    highlightLevel: getHighlightLevel(rating),
  };
};
