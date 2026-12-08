import { describe, test, expect } from "vitest";
import { getCellData, smiModeLabel } from "./SMIHelpers";

describe("SMIHelpers", () => {
  const smiScores = { smi_vc_score: "3.5" };

  test("getCellData returns parsed score + rating + display + highlightLevel", () => {
    const result = getCellData("smi_vc_score", smiScores);
    expect(result).toEqual({
      score: 3.5,
      rating: expect.any(String),
      display: expect.stringContaining("3.5"),
      highlightLevel: expect.any(String),
    });
  });

  test("getCellData returns null when the mode has no score", () => {
    expect(getCellData("smi_ac_score", smiScores)).toBeNull();
  });

  test("smiModeLabel marks reversed scales with an asterisk", () => {
    expect(smiModeLabel("smi_vc_score")).toBe("Vulnerable Child");
    expect(smiModeLabel("smi_cc_score")).toBe("Contented Child *");
    expect(smiModeLabel("smi_ha_score")).toBe("Healthy Adult *");
  });

  test("getCellData returns correct highlightLevel for different ratings", () => {
    const highScore = { smi_vc_score: "3.5" };
    const resultHigh = getCellData("smi_vc_score", highScore);
    expect(resultHigh?.highlightLevel).toBe("highlight");

    const severeScore = { smi_vc_score: "10" };
    const resultSevere = getCellData("smi_vc_score", severeScore);
    expect(resultSevere?.highlightLevel).toBe("severe");

    const normalScore = { smi_vc_score: "1" };
    const resultNone = getCellData("smi_vc_score", normalScore);
    expect(resultNone?.highlightLevel).toBe("none");
  });

  test("returns null if the score is null or empty string", () => {
    expect(getCellData("smi_vc_score", { smi_vc_score: null })).toBeNull();
    expect(getCellData("smi_vc_score", { smi_vc_score: "" })).toBeNull();
  });

  test("returns null if the score is not a valid number", () => {
    expect(getCellData("smi_vc_score", { smi_vc_score: "abc" })).toBeNull();
    expect(getCellData("smi_vc_score", { smi_vc_score: "NaN" })).toBeNull();
  });
});
