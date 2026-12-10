import { describe, test, expect } from "vitest";
import { shouldHighlight, getHighlightLevel, highlightBackground } from "./highlight";

describe("highlight", () => {
  test("shouldHighlight detects high severity ratings", () => {
    expect(shouldHighlight("High")).toBe(true);
    expect(shouldHighlight("Very High")).toBe(true);
    expect(shouldHighlight("Severe")).toBe(false);
    expect(shouldHighlight("Medium")).toBe(false);
    expect(shouldHighlight("Low")).toBe(false);
    expect(shouldHighlight("")).toBe(false);
  });

  test("getHighlightLevel returns correct highlight level", () => {
    expect(getHighlightLevel("Severe")).toBe("severe");
    expect(getHighlightLevel("High")).toBe("highlight");
    expect(getHighlightLevel("Very High")).toBe("highlight");
    expect(getHighlightLevel("Medium")).toBe("none");
    expect(getHighlightLevel("Low")).toBe("none");
    expect(getHighlightLevel("")).toBe("none");
  });

  test("highlightBackground colours severe cells red and high cells yellow", () => {
    expect(highlightBackground("severe")).toBe("bg-red-300");
    expect(highlightBackground("highlight")).toBe("bg-yellow-200");
  });

  test("highlightBackground leaves other cells plain, or uses the background the table asks for", () => {
    expect(highlightBackground("none")).toBe("");
    expect(highlightBackground("none", "bg-grey")).toBe("bg-grey");
    expect(highlightBackground("severe", "bg-grey")).toBe("bg-red-300");
  });
});
