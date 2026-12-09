import { render } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";
import BURNS from "./BURNS";
import ChoiceQuestionnaire from "../components/ChoiceQuestionnaire";
import BURNS_ITEMS from "../data/BURNSItems";
import { submitBurnsForm } from "../api/formsFrontend";

vi.mock("../components/ChoiceQuestionnaire", () => ({ default: vi.fn(() => null) }));

describe("BURNS page", () => {
  test("shows the BAI items, titled by number and text, and submits them as a BURNS form", () => {
    render(<BURNS />);

    const props = vi.mocked(ChoiceQuestionnaire).mock.calls[0]![0];
    expect(props.questionnaire).toBe("BURNS");
    expect(props.items).toBe(BURNS_ITEMS);
    expect(props.submitFn).toBe(submitBurnsForm);
    expect(props.titleOf(BURNS_ITEMS[0]!)).toBe("1: Anxiety, nervousness, worry or fear");
  });
});
