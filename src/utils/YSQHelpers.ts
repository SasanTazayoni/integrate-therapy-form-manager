import { NavigateFunction } from "react-router-dom";
import { submitYSQForm, type Answers } from "../api/formsFrontend";
import { Item } from "../data/YSQCommon";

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

export const normalizeCode = (code: string): string =>
  code.replace(/\/.*$/, "").toLowerCase();

export const extractNumber = (scoreString: string | null | undefined): string => {
  if (!scoreString) return "";
  const match = scoreString.match(/^\d+/);
  return match ? match[0] : "";
};

export const extractRating = (scoreString: string | null | undefined): string => {
  if (!scoreString) return "";
  const dashIndex = scoreString.indexOf("-");
  return dashIndex === -1 ? "" : scoreString.slice(dashIndex + 1);
};

export const submitYSQWithToken = async ({
  token,
  answers,
  setFormError,
  setShowInvalidTokenModal,
  navigate,
}: {
  token?: string;
  answers: Answers;
  setFormError: (message: string) => void;
  setShowInvalidTokenModal: (value: boolean) => void;
  navigate: NavigateFunction;
}) => {
  if (!token) {
    setFormError("Token missing");
    return;
  }

  const { ok, error, code } = await submitYSQForm({ token, answers });

  if (!ok) {
    if (code === "INVALID_TOKEN") {
      setShowInvalidTokenModal(true);
      return;
    }
    setFormError(error ?? "Failed to submit the YSQ form.");
    return;
  }

  setFormError("");
  navigate("/submitted");
};

export type SelectedColumn = "raw" | "456" | null;

export type YSQTableSchema = { name: string; code: string; max: number };

export const headerTextClass = (
  column: "raw" | "456",
  selectedColumn: SelectedColumn
): string => (selectedColumn === column ? "text-gray-900" : "text-gray-500");

export const cellTextClass = (
  column: "raw" | "456",
  selectedColumn: SelectedColumn
): string => (selectedColumn === column ? "text-gray-900" : "text-gray-300");

export const getSchemaRowScores = (
  schema: YSQTableSchema,
  selectedColumn: SelectedColumn,
  ysqScores: Record<string, string | null>,
  ysq456Scores: Record<string, string | null>
) => {
  const normCode = normalizeCode(schema.code);
  const rawKey = `ysq_${normCode}_score`;
  const score456Key = `ysq_${normCode}_456`;

  const rawScore = extractNumber(ysqScores[rawKey]);
  const score456 = extractNumber(ysq456Scores[score456Key]);

  const rating = selectedColumn ? extractRating(ysq456Scores[score456Key]) : "";

  const highlightLevel = getHighlightLevel(rating);

  return { rawScore, score456, rating, highlightLevel };
};
