import { render, fireEvent } from "@testing-library/react";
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
});
