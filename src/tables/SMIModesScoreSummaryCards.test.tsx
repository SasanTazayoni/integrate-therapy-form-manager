import { describe, test, expect } from "vitest";
import { render } from "@testing-library/react";
import SMIModesScoreSummaryCards from "./SMIModesScoreSummaryCards";
import type { SmiScoreKey } from "../../backend/data/smiModes";

describe("SMIModesScoreSummaryCards", () => {
  const modeGroups: { label: string; items: SmiScoreKey[] }[] = [
    { label: "Child Modes", items: ["smi_vc_score", "smi_ac_score"] },
    { label: "Coping Modes", items: ["smi_cs_score"] },
  ];

  const smiTableData = {
    smi_vc_score: { column: "Average - Moderate", alignment: "center" as const },
    smi_ac_score: { column: "High - Very High", alignment: "left" as const },
    smi_cs_score: { column: null, alignment: null },
  };

  test("renders the correct number of cards", () => {
    const { container } = render(
      <SMIModesScoreSummaryCards
        modeGroups={modeGroups}
        smiTableData={smiTableData}
      />
    );

    const cards = container.querySelectorAll(".border-2");
    expect(cards.length).toBe(modeGroups.length);
    expect(cards[0]!.textContent).toContain("Child Modes");
    expect(cards[1]!.textContent).toContain("Coping Modes");
  });

  test("renders all mode items with their corresponding column values", () => {
    const { container } = render(
      <SMIModesScoreSummaryCards
        modeGroups={modeGroups}
        smiTableData={smiTableData}
      />
    );

    const firstCardItems = container
      .querySelectorAll(".border-2")[0]!
      .querySelectorAll("li");
    expect(firstCardItems[0]!.textContent).toBe(
      "Vulnerable Child:Average - Moderate"
    );
    expect(firstCardItems[1]!.textContent).toBe("Angry Child:High - Very High");

    const secondCardItems = container
      .querySelectorAll(".border-2")[1]!
      .querySelectorAll("li");
    expect(secondCardItems[0]!.textContent).toBe("Compliant Surrenderer:");
  });

  test("renders empty string for modes with null column", () => {
    const { container } = render(
      <SMIModesScoreSummaryCards
        modeGroups={modeGroups}
        smiTableData={smiTableData}
      />
    );

    const secondCardItem = container
      .querySelectorAll(".border-2")[1]!
      .querySelector("li");
    expect(secondCardItem).toBeTruthy();
    expect(secondCardItem!.textContent).toBe("Compliant Surrenderer:");
  });

  test("renders all modes with their columns", () => {
    const smiTableData = {
      smi_vc_score: { column: "Average - Moderate", alignment: "center" as const },
      smi_ac_score: { column: "Moderate - High", alignment: "right" as const },
    };

    const { container } = render(
      <SMIModesScoreSummaryCards
        modeGroups={modeGroups}
        smiTableData={smiTableData}
      />
    );

    const items = container
      .querySelectorAll(".border-2")[0]!
      .querySelectorAll("li");
    expect(items[0]!.textContent).toBe("Vulnerable Child:Average - Moderate");
    expect(items[1]!.textContent).toBe("Angry Child:Moderate - High");
  });
});
