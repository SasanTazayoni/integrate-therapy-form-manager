import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";
import YSQQuestions from "./YSQQuestions";

describe("YSQQuestions", () => {
  const item = {
    id: 1,
    prompt: "How often do you feel stressed?",
    category: "st",
  };

  test("renders question number, prompt, and category", () => {
    const { getByText } = render(
      <YSQQuestions item={item} value={undefined} onChange={() => {}} />
    );

    expect(getByText("1")).toBeInTheDocument();
    expect(getByText(item.prompt)).toBeInTheDocument();
    expect(getByText(item.category)).toBeInTheDocument();
  });

  test("renders the input with correct value", () => {
    const { getByRole } = render(
      <YSQQuestions item={item} value={3} onChange={() => {}} />
    );
    const input = getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("3");
  });

  test("calls onChange with number when valid input is entered", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <YSQQuestions item={item} value={undefined} onChange={onChange} />
    );

    const input = getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "5" } });

    expect(onChange).toHaveBeenCalledWith(5);
  });

  test("calls onChange with undefined when input is cleared", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <YSQQuestions item={item} value={3} onChange={onChange} />
    );

    const input = getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "" } });

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  test("does not call onChange for invalid numbers outside 1-6", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <YSQQuestions item={item} value={3} onChange={onChange} />
    );

    const input = getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "10" } });
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.change(input, { target: { value: "-2" } });

    expect(onChange).not.toHaveBeenCalled();
  });

  test("applies error class when showError is true", () => {
    const { getByRole } = render(
      <YSQQuestions item={item} value={3} onChange={() => {}} showError />
    );

    const input = getByRole("spinbutton");
    expect(input.classList.contains("error")).toBe(true);
  });

  test("calls select on input focus", () => {
    const { getByRole } = render(
      <YSQQuestions item={item} value={3} onChange={() => {}} />
    );

    const input = getByRole("spinbutton") as HTMLInputElement;
    input.select = vi.fn();
    fireEvent.focus(input);
    expect(input.select).toHaveBeenCalled();
  });

  test("ignores other keys without moving focus or blocking typing", () => {
    const onArrowDown = vi.fn();
    const onArrowUp = vi.fn();
    const { getByRole } = render(
      <YSQQuestions
        item={item}
        value={3}
        onChange={() => {}}
        onArrowDown={onArrowDown}
        onArrowUp={onArrowUp}
      />
    );

    const notPrevented = fireEvent.keyDown(getByRole("spinbutton"), { key: "Enter" });

    expect(notPrevented).toBe(true);
    expect(onArrowDown).not.toHaveBeenCalled();
    expect(onArrowUp).not.toHaveBeenCalled();
  });

  test("calls onArrowDown when ArrowDown key is pressed", () => {
    const onArrowDown = vi.fn();
    const { getByRole } = render(
      <YSQQuestions
        item={item}
        value={3}
        onChange={() => {}}
        onArrowDown={onArrowDown}
      />
    );

    const input = getByRole("spinbutton");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(onArrowDown).toHaveBeenCalled();
  });

  test("calls onArrowUp when ArrowUp key is pressed", () => {
    const onArrowUp = vi.fn();
    const { getByRole } = render(
      <YSQQuestions
        item={item}
        value={3}
        onChange={() => {}}
        onArrowUp={onArrowUp}
      />
    );

    const input = getByRole("spinbutton");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onArrowUp).toHaveBeenCalled();
  });
  test("names the input after its question number and text, for screen readers", () => {
    const { getByRole } = render(
      <YSQQuestions item={item} value={undefined} onChange={() => {}} />
    );

    expect(getByRole("spinbutton", { name: "Question 1 How often do you feel stressed?" })).toBeInTheDocument();
  });

  test("gives each question its own label, even with the same number on the page", () => {
    const { getAllByRole } = render(
      <>
        <YSQQuestions item={item} value={undefined} onChange={() => {}} />
        <YSQQuestions item={{ ...item, id: 2, prompt: "Another question" }} value={undefined} onChange={() => {}} />
      </>
    );

    const names = getAllByRole("spinbutton").map((input) => input.getAttribute("aria-labelledby"));
    expect(new Set(names).size).toBe(2);
    expect(getAllByRole("spinbutton", { name: "Question 2 Another question" })).toHaveLength(1);
  });

  test("marks an unanswered question as invalid only when the error is shown", () => {
    const { getByRole, rerender } = render(
      <YSQQuestions item={item} value={undefined} onChange={() => {}} />
    );
    expect(getByRole("spinbutton")).not.toHaveAttribute("aria-invalid");

    rerender(<YSQQuestions item={item} value={undefined} onChange={() => {}} showError />);
    expect(getByRole("spinbutton")).toHaveAttribute("aria-invalid", "true");
  });
});
