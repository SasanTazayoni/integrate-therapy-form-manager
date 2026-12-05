import { describe, test, expect } from "vitest";
import { normalizeLabel } from "./SMIScoreUtilsBackend";
import { smiBoundaries } from "../data/SMIBoundariesBackend";

describe("SMI Score Utils", () => {
  describe("normalizeLabel", () => {
    test("normalizes labels correctly", () => {
      expect(normalizeLabel("Burn's Anxiety (BAI)")).toBe("burns anxiety bai");
      expect(normalizeLabel("  Test-Label - Example  ")).toBe(
        "test label example"
      );
      expect(normalizeLabel("Special@#Chars!!")).toBe("specialchars");
    });
  });

  test("smiBoundaries contains all expected scale keys", () => {
    expect(Object.keys(smiBoundaries)).toEqual([
      "smi_vc_score",
      "smi_ac_score",
      "smi_ec_score",
      "smi_ic_score",
      "smi_uc_score",
      "smi_cc_score",
      "smi_cs_score",
      "smi_dp_score",
      "smi_dss_score",
      "smi_sa_score",
      "smi_ba_score",
      "smi_pp_score",
      "smi_dc_score",
      "smi_ha_score",
    ]);
  });
});
