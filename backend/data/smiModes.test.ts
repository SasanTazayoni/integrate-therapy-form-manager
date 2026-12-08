import { describe, test, expect } from "vitest";
import {
  SMI_BOUNDARIES,
  SMI_LABELS,
  SMI_MODE_NAMES,
  SMI_SCORE_KEYS,
  isReversedSmiScale,
  isSmiScoreKey,
} from "./smiModes";

describe("SMI modes", () => {
  test("every mode has one boundary per label, running from one end of the 1-6 scale to the other", () => {
    for (const key of SMI_SCORE_KEYS) {
      const boundaries = SMI_BOUNDARIES[key];
      expect(boundaries).toHaveLength(SMI_LABELS.length);
      const sorted = [...boundaries].sort((first, second) => first - second);
      expect(isReversedSmiScale(key) ? [...sorted].reverse() : sorted).toEqual(boundaries);
      expect(sorted[0]).toBe(1);
      expect(sorted[sorted.length - 1]).toBe(6);
    }
  });

  test("only Contented Child and Healthy Adult are reversed", () => {
    expect(SMI_SCORE_KEYS.filter(isReversedSmiScale)).toEqual(["smi_cc_score", "smi_ha_score"]);
  });

  test("mode names are unique", () => {
    const names = Object.values(SMI_MODE_NAMES);
    expect(new Set(names).size).toBe(SMI_SCORE_KEYS.length);
  });

  test("recognises SMI score keys", () => {
    expect(isSmiScoreKey("smi_vc_score")).toBe(true);
    expect(isSmiScoreKey("vc")).toBe(false);
    expect(isSmiScoreKey("smi_xx_score")).toBe(false);
  });
});
