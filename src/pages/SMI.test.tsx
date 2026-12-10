import { describe, test, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import SMI from "./SMI";
import NumberQuestionnaire from "../components/NumberQuestionnaire";
import SMIInstructions from "../components/SMIInstructions";
import SMIItems from "../data/SMIItems";
import { SMI_RATING_SCALE } from "../data/ratingScales";
import { submitSMIForm } from "../api/formsFrontend";

vi.mock("../components/NumberQuestionnaire", () => ({ default: vi.fn(() => null) }));

describe("SMI page", () => {
  test("runs the shared number questionnaire with the SMI questions, instructions, rating scale and submit call", () => {
    render(<SMI />);

    const props = vi.mocked(NumberQuestionnaire).mock.calls[0]![0] as ComponentProps<typeof NumberQuestionnaire>;
    expect(props.questionnaire).toBe("SMI");
    expect(props.items).toBe(SMIItems);
    expect((props.instructions as ReactElement).type).toBe(SMIInstructions);
    expect(props.ratingScale).toEqual({ title: "SMI Frequency Scale", items: SMI_RATING_SCALE });
    expect(props.submitFn).toBe(submitSMIForm);
  });
});
