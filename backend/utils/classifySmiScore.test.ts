import { describe, test, expect } from "vitest";
import { classifySmiScore } from "./classifySmiScore";
import { SMI_BOUNDARIES } from "../data/smiModes";

describe("classifySmiScore", () => {
  test("returns correct label for ascending scale (smi_vc_score)", () => {
    const boundaries = SMI_BOUNDARIES.smi_vc_score;

    expect(classifySmiScore(1, boundaries)).toBe("Very Low");
    expect(classifySmiScore(1.48, boundaries)).toBe("Average");
    expect(classifySmiScore(2.5, boundaries)).toBe("Moderate");
    expect(classifySmiScore(4.5, boundaries)).toBe("Very High");
    expect(classifySmiScore(6, boundaries)).toBe("Severe");
  });

  test("returns correct label for reversed scale (smi_cc_score)", () => {
    const boundaries = SMI_BOUNDARIES.smi_cc_score;

    expect(classifySmiScore(6, boundaries)).toBe("Very Low");
    expect(classifySmiScore(4.5, boundaries)).toBe("Moderate");
    expect(classifySmiScore(1, boundaries)).toBe("Severe");
  });

  test("returns the label of the closest boundary", () => {
    expect(classifySmiScore(9, [0, 10, 20])).toBe("Average");
  });

  test("returns first label when score matches first boundary exactly", () => {
    expect(classifySmiScore(0, [0, 10, 20])).toBe("Very Low");
  });

  test("returns last label when score matches last boundary exactly", () => {
    expect(classifySmiScore(20, [0, 10, 20])).toBe("Moderate");
  });

  test("throws instead of returning undefined when there are more boundaries than labels", () => {
    expect(() => classifySmiScore(7, [1, 2, 3, 4, 5, 6, 7])).toThrow("No SMI label for boundary 6");
  });
});
