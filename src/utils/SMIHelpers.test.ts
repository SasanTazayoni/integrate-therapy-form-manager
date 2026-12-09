import { describe, test, expect } from "vitest";
import { getCellData, smiModeLabel } from "./SMIHelpers";
import type { SmiSubmission } from "../../backend/data/apiTypes";

const smiWith = (scores: Partial<SmiSubmission["scores"]>) =>
  ({ submittedAt: null, scores }) as SmiSubmission;

describe("SMIHelpers", () => {
  test("getCellData shows the score with its label", () => {
    const smi = smiWith({ smi_vc_score: { score: 3.5, label: "High" } });

    expect(getCellData("smi_vc_score", smi)).toEqual({ display: "3.5 (High)", highlightLevel: "highlight" });
  });

  test("getCellData returns null when there is no SMI submission or the mode has no score", () => {
    expect(getCellData("smi_vc_score", null)).toBeNull();
    expect(getCellData("smi_ac_score", smiWith({ smi_vc_score: { score: 3.5, label: "High" } }))).toBeNull();
  });

  test.each([
    ["Severe", "severe"],
    ["Very High", "highlight"],
    ["High", "highlight"],
    ["Moderate", "none"],
    ["Very Low", "none"],
  ])("getCellData highlights a %s label as %s", (label, level) => {
    expect(getCellData("smi_vc_score", smiWith({ smi_vc_score: { score: 2, label } }))?.highlightLevel).toBe(level);
  });

  test("smiModeLabel marks reversed scales with an asterisk", () => {
    expect(smiModeLabel("smi_vc_score")).toBe("Vulnerable Child");
    expect(smiModeLabel("smi_cc_score")).toBe("Contented Child *");
    expect(smiModeLabel("smi_ha_score")).toBe("Healthy Adult *");
  });
});
