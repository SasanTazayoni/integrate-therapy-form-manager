import { describe, test, expect } from "vitest";
import { getCellData } from "./SMIHelpers";

describe("SMIHelpers", () => {
  const smiScores = { smi_vc_score: "3.5" };

  test("getCellData returns parsed score + rating + display + highlightLevel", () => {
    const result = getCellData("Vulnerable Child", smiScores);
    expect(result).toEqual({
      score: 3.5,
      rating: expect.any(String),
      display: expect.stringContaining("3.5"),
      highlightLevel: expect.any(String),
    });
  });

  test("getCellData returns null for invalid mode", () => {
    expect(getCellData("NotARealMode", smiScores)).toBeNull();
  });

  test("getCellData returns correct highlightLevel for different ratings", () => {
    const highScore = { smi_vc_score: "3.5" };
    const resultHigh = getCellData("Vulnerable Child", highScore);
    expect(resultHigh?.highlightLevel).toBe("highlight");

    const severeScore = { smi_vc_score: "10" };
    const resultSevere = getCellData("Vulnerable Child", severeScore);
    expect(resultSevere?.highlightLevel).toBe("severe");

    const normalScore = { smi_vc_score: "1" };
    const resultNone = getCellData("Vulnerable Child", normalScore);
    expect(resultNone?.highlightLevel).toBe("none");
  });

  test("returns null if the score is null or empty string", () => {
    expect(getCellData("Vulnerable Child", { smi_vc_score: null })).toBeNull();
    expect(getCellData("Vulnerable Child", { smi_vc_score: "" })).toBeNull();
  });

  test("returns null if the score is not a valid number", () => {
    expect(getCellData("Vulnerable Child", { smi_vc_score: "abc" })).toBeNull();
    expect(getCellData("Vulnerable Child", { smi_vc_score: "NaN" })).toBeNull();
  });
});
