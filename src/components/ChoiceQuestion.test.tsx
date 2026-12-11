import { render, fireEvent } from "@testing-library/react";
import { DOUBLE_CLICK_MS } from "../constants/timings";
import { QUESTIONNAIRE_ERROR_ID } from "../constants/elementIds";
import { describe, test, expect, vi } from "vitest";
import ChoiceQuestion from "./ChoiceQuestion";

const options = [
  { value: 0, text: "Not at all" },
  { value: 1, text: "Somewhat" },
  { value: 2, text: "Moderately" },
  { value: 3, text: "A lot" },
];

const renderQuestion = (overrides: Partial<React.ComponentProps<typeof ChoiceQuestion<number>>> = {}) => {
  const onChange = vi.fn();
  const utils = render(
    <ChoiceQuestion id={7} title="7: Feeling tense" options={options} answer={undefined} missing={false} onChange={onChange} {...overrides} />
  );
  return { ...utils, onChange };
};

describe("ChoiceQuestion", () => {
  test("renders the title and one radio button per option, grouped by question", () => {
    const { getByText, getByLabelText } = renderQuestion();

    expect(getByText("7: Feeling tense")).toBeInTheDocument();
    for (const option of options) {
      const input = getByLabelText(`${option.value}${option.text}`);
      expect(input).toHaveAttribute("type", "radio");
      expect(input).toHaveAttribute("name", "q7");
      expect(input).toHaveAttribute("value", String(option.value));
    }
  });

  test("checks only the option that matches the answer", () => {
    const { getByLabelText } = renderQuestion({ answer: 2 });

    expect(getByLabelText("2Moderately")).toBeChecked();
    expect(getByLabelText("1Somewhat")).not.toBeChecked();
  });

  test("marks the question when it was left unanswered", () => {
    const { container } = renderQuestion({ missing: true });

    expect(container.querySelector("fieldset")).toHaveClass("question", "missing");
  });

  test("is a radio group named after its question, for screen readers", () => {
    const { getByRole } = renderQuestion();

    const group = getByRole("radiogroup", { name: "7: Feeling tense" });
    expect(group).not.toHaveAttribute("aria-invalid");
    expect(group).not.toHaveAttribute("aria-describedby");
  });

  test("tells screen readers an unanswered question is invalid", () => {
    const { getByRole } = renderQuestion({ missing: true });

    expect(getByRole("radiogroup", { name: "7: Feeling tense" })).toHaveAttribute("aria-invalid", "true");
    expect(getByRole("radiogroup", { name: "7: Feeling tense" })).toHaveAttribute("aria-describedby", QUESTIONNAIRE_ERROR_ID);
  });

  test("reports the chosen value as a number", () => {
    const { getByLabelText, onChange } = renderQuestion();

    fireEvent.click(getByLabelText("3A lot"));

    expect(onChange).toHaveBeenCalledWith(7, 3);
  });

  test("right-clicking the chosen option clears the answer", () => {
    const { getByLabelText, onChange } = renderQuestion({ answer: 1 });

    fireEvent.contextMenu(getByLabelText("1Somewhat").closest(".option")!);

    expect(onChange).toHaveBeenCalledWith(7, undefined);
  });

  test("right-clicking an option that is not chosen does nothing", () => {
    const { getByLabelText, onChange } = renderQuestion({ answer: 1 });

    fireEvent.contextMenu(getByLabelText("3A lot").closest(".option")!);

    expect(onChange).not.toHaveBeenCalled();
  });

  test("choosing the selected option again clears the answer, by mouse, touch or keyboard", () => {
    const { getByLabelText, onChange } = renderQuestion({ answer: 2 });

    fireEvent.click(getByLabelText("2Moderately"));

    expect(onChange).toHaveBeenCalledWith(7, undefined);
  });

  test("choosing a different option selects it without clearing anything", () => {
    const { getByLabelText, onChange } = renderQuestion({ answer: 2 });

    fireEvent.click(getByLabelText("1Somewhat"));

    expect(onChange).toHaveBeenCalledWith(7, 1);
    expect(onChange).not.toHaveBeenCalledWith(7, undefined);
  });

  test("Space on the chosen option clears it, for keyboard users, but Space on another option or other keys do not", () => {
    const chosen = renderQuestion({ answer: 2 });
    fireEvent.keyUp(chosen.getByLabelText("2Moderately"), { key: " " });
    expect(chosen.onChange).toHaveBeenCalledWith(7, undefined);
    chosen.unmount();

    const other = renderQuestion({ answer: 2 });
    fireEvent.keyUp(other.getByLabelText("1Somewhat"), { key: " " });
    fireEvent.keyUp(other.getByLabelText("2Moderately"), { key: "Enter" });
    expect(other.onChange).not.toHaveBeenCalled();
  });

  test("a double-click chooses an answer and keeps it; only a separate, later click clears it", () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      const question = (answer: number | undefined) => (
        <ChoiceQuestion id={7} title="7: Feeling tense" options={options} answer={answer} missing={false} onChange={onChange} />
      );
      const { getByLabelText, rerender } = render(question(undefined));

      fireEvent.click(getByLabelText("2Moderately"));
      expect(onChange).toHaveBeenLastCalledWith(7, 2);
      rerender(question(2));

      vi.advanceTimersByTime(150);
      fireEvent.click(getByLabelText("2Moderately"));
      expect(onChange).not.toHaveBeenCalledWith(7, undefined);

      vi.advanceTimersByTime(DOUBLE_CLICK_MS);
      fireEvent.click(getByLabelText("2Moderately"));
      expect(onChange).toHaveBeenLastCalledWith(7, undefined);
    } finally {
      vi.useRealTimers();
    }
  });
});
