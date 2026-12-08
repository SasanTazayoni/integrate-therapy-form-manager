import { describe, test, expect } from "vitest";
import { classifyBoundaryAndAlignment } from "./SMIUtils";
import { SMI_BOUNDARIES } from "../../backend/data/smiModes";

const NO_RESULT = { column: null, alignment: null };

describe("classifyBoundaryAndAlignment", () => {
  test("returns nulls when scoreStr is null", () => {
    expect(classifyBoundaryAndAlignment(null, "smi_vc_score")).toEqual(NO_RESULT);
  });

  test("returns nulls when score is NaN", () => {
    expect(classifyBoundaryAndAlignment("abc", "smi_vc_score")).toEqual(NO_RESULT);
  });

  test("classifies a score inside a boundary range (ascending boundaries)", () => {
    const boundaries = SMI_BOUNDARIES.smi_vc_score;
    const lower = Math.min(boundaries[0]!, boundaries[1]!);
    const upper = Math.max(boundaries[0]!, boundaries[1]!);
    const midpoint = (lower + upper) / 2;

    expect(classifyBoundaryAndAlignment(`${midpoint}`, "smi_vc_score").alignment).toBe("center");
    expect(classifyBoundaryAndAlignment(`${lower}`, "smi_vc_score").alignment).toBe("left");
    expect(classifyBoundaryAndAlignment(`${upper}`, "smi_vc_score").alignment).toBe("right");
  });

  test("returns null if score not in any boundary range", () => {
    expect(classifyBoundaryAndAlignment("106", "smi_vc_score")).toEqual(NO_RESULT);
  });

  test("works for descending boundaries", () => {
    const result = classifyBoundaryAndAlignment("5.5", "smi_cc_score");
    expect(result.column).toBe("Very Low - Average");
    expect(["left", "center", "right"]).toContain(result.alignment);
  });
});
