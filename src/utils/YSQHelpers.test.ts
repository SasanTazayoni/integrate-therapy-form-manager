import { describe, test, expect } from "vitest";
import { shouldHighlight, getHighlightLevel } from "./YSQHelpers";

describe("YSQHelpers", () => {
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
});
