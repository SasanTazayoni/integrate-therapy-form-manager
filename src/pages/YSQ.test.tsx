import { describe, test, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import YSQ from "./YSQ";
import NumberQuestionnaire from "../components/NumberQuestionnaire";
import YSQInstructions from "../components/YSQInstructions";
import YSQAllItems from "../data/YSQAllItems";
import { YSQ_RATING_SCALE } from "../data/ratingScales";
import { submitYSQForm } from "../api/formsFrontend";

vi.mock("../components/NumberQuestionnaire", () => ({ default: vi.fn(() => null) }));

describe("YSQ page", () => {
  test("runs the shared number questionnaire with the YSQ questions, instructions, rating scale and submit call", () => {
    render(<YSQ />);

    const props = vi.mocked(NumberQuestionnaire).mock.calls[0]![0] as ComponentProps<typeof NumberQuestionnaire>;
    expect(props.questionnaire).toBe("YSQ");
    expect(props.items).toBe(YSQAllItems);
    expect((props.instructions as ReactElement).type).toBe(YSQInstructions);
    expect(props.ratingScale).toEqual({ title: "YSQ Rating Scale", items: YSQ_RATING_SCALE });
    expect(props.submitFn).toBe(submitYSQForm);
  });
});
