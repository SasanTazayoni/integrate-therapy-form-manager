import { render } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";
import BECKS from "./BECKS";
import ChoiceQuestionnaire from "../components/ChoiceQuestionnaire";
import BECKS_ITEMS from "../data/BECKSItems";
import { submitBecksForm } from "../api/formsFrontend";

vi.mock("../components/ChoiceQuestionnaire", () => ({ default: vi.fn(() => null) }));

describe("BECKS page", () => {
  test("shows the BDI items, titled by their number, and submits them as a BECKS form", () => {
    render(<BECKS />);

    const props = vi.mocked(ChoiceQuestionnaire).mock.calls[0]![0];
    expect(props.questionnaire).toBe("BECKS");
    expect(props.items).toBe(BECKS_ITEMS);
    expect(props.submitFn).toBe(submitBecksForm);
    expect(props.titleOf(BECKS_ITEMS[0]!)).toBe("1.");
  });
});
