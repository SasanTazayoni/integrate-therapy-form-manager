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
  ["high", "very high"].some((r) => rating.toLowerCase().includes(r));

export const getHighlightLevel = (rating: string): HighlightLevel => {
  if (rating.toLowerCase().includes("severe")) return "severe";
  if (shouldHighlight(rating)) return "highlight";
  return "none";
};

export const normalizeCode = (code: string): string =>
  code.split("/")[0].toLowerCase();

export const extractNumber = (scoreString: string | null | undefined): string => {
  if (!scoreString) return "";
  const match = scoreString.match(/^\d+/);
  return match ? match[0] : "";
};

export const extractRating = (scoreString: string | null | undefined): string => {
  if (!scoreString) return "";
  const match = scoreString.match(/-(.+)$/);
  return match ? match[1] : "";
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
  setFormError: (msg: string) => void;
  setShowInvalidTokenModal: (val: boolean) => void;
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
