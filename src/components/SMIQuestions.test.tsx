import { describe, test, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import SMIQuestion from "./SMIQuestions";

describe("SMIQuestions", () => {
  const item = {
    id: 1,
    prompt: "Sample question?",
    options: [] as { value: 1 | 2 | 3 | 4 | 5 | 6; text: string }[],
    category: "test",
  };

  test("renders question number and prompt", () => {
    const { getByText, getByTestId } = render(
      <SMIQuestion item={item} value={undefined} onChange={vi.fn()} />
    );

    expect(getByText(item.id)).toBeDefined();
    expect(getByText(item.prompt)).toBeDefined();
    expect(getByTestId("input-1")).toBeDefined();
  });

  test("renders initial value", () => {
    const { getByTestId } = render(
      <SMIQuestion item={item} value={3} onChange={vi.fn()} />
    );
    expect((getByTestId("input-1") as HTMLInputElement).value).toBe("3");
  });

  test("calls onChange with valid number", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(
      <SMIQuestion item={item} value={undefined} onChange={onChange} />
    );

    const input = getByTestId("input-1");
    fireEvent.change(input, { target: { value: "4" } });
    expect(onChange).toHaveBeenCalledWith(4);
    fireEvent.change(input, { target: { value: "10" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test("calls onChange with undefined when input cleared", () => {
    const onChange = vi.fn();
    const { getByTestId } = render(
      <SMIQuestion item={item} value={2} onChange={onChange} />
    );

    const input = getByTestId("input-1");
    fireEvent.change(input, { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  test("applies error class when showError is true", () => {
    const { getByTestId } = render(
      <SMIQuestion item={item} value={1} onChange={vi.fn()} showError={true} />
    );

    const input = getByTestId("input-1");
    expect(input.className).toContain("error");
  });

  test("selects input content on focus", () => {
    const { getByTestId } = render(
      <SMIQuestion item={item} value={3} onChange={vi.fn()} />
    );

    const input = getByTestId("input-1") as HTMLInputElement;
    input.select = vi.fn();
    fireEvent.focus(input);
    expect(input.select).toHaveBeenCalled();
  });

  test("ignores other keys without moving focus or blocking typing", () => {
    const onArrowDown = vi.fn();
    const onArrowUp = vi.fn();
    const { getByTestId } = render(
      <SMIQuestion
        item={item}
        value={3}
        onChange={vi.fn()}
        onArrowDown={onArrowDown}
        onArrowUp={onArrowUp}
      />
    );

    const notPrevented = fireEvent.keyDown(getByTestId("input-1"), { key: "Enter" });

    expect(notPrevented).toBe(true);
    expect(onArrowDown).not.toHaveBeenCalled();
    expect(onArrowUp).not.toHaveBeenCalled();
  });

  test("calls onArrowDown when ArrowDown key is pressed", () => {
    const onArrowDown = vi.fn();
    const { getByTestId } = render(
      <SMIQuestion
        item={item}
        value={3}
        onChange={vi.fn()}
        onArrowDown={onArrowDown}
      />
    );

    const input = getByTestId("input-1");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(onArrowDown).toHaveBeenCalled();
  });

  test("calls onArrowUp when ArrowUp key is pressed", () => {
    const onArrowUp = vi.fn();
    const { getByTestId } = render(
      <SMIQuestion
        item={item}
        value={3}
        onChange={vi.fn()}
        onArrowUp={onArrowUp}
      />
    );

    const input = getByTestId("input-1");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onArrowUp).toHaveBeenCalled();
  });
  test("names the input after its question number and text, for screen readers", () => {
    const { getByRole } = render(
      <SMIQuestion item={item} value={undefined} onChange={vi.fn()} />
    );

    expect(getByRole("spinbutton", { name: "Question 1 Sample question?" })).toBeInTheDocument();
  });

  test("gives each question its own label, even with the same number on the page", () => {
    const { getAllByRole } = render(
      <>
        <SMIQuestion item={item} value={undefined} onChange={vi.fn()} />
        <SMIQuestion item={{ ...item, id: 2, prompt: "Another question" }} value={undefined} onChange={vi.fn()} />
      </>
    );

    const names = getAllByRole("spinbutton").map((input) => input.getAttribute("aria-labelledby"));
    expect(new Set(names).size).toBe(2);
    expect(getAllByRole("spinbutton", { name: "Question 2 Another question" })).toHaveLength(1);
  });

  test("marks an unanswered question as invalid only when the error is shown", () => {
    const { getByRole, rerender } = render(
      <SMIQuestion item={item} value={undefined} onChange={vi.fn()} />
    );
    expect(getByRole("spinbutton")).not.toHaveAttribute("aria-invalid");

    rerender(<SMIQuestion item={item} value={undefined} onChange={vi.fn()} showError />);
    expect(getByRole("spinbutton")).toHaveAttribute("aria-invalid", "true");
  });
});
