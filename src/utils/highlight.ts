export type HighlightLevel = "none" | "highlight" | "severe";

export const shouldHighlight = (rating: string): boolean =>
  ["high", "very high"].some((level) => rating.toLowerCase().includes(level));

export const getHighlightLevel = (rating: string): HighlightLevel => {
  if (rating.toLowerCase().includes("severe")) return "severe";
  if (shouldHighlight(rating)) return "highlight";
  return "none";
};

const HIGHLIGHT_BACKGROUND = {
  severe: "bg-red-300",
  highlight: "bg-yellow-200",
} as const;

export const highlightBackground = (level: HighlightLevel, unhighlighted = ""): string =>
  level === "none" ? unhighlighted : HIGHLIGHT_BACKGROUND[level];
