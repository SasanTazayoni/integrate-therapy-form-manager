import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";
import QuestionnaireActions from "./QuestionnaireActions";
import { SUBMITTING_MESSAGE } from "../constants/messages";

const renderActions = (props: Partial<React.ComponentProps<typeof QuestionnaireActions>> = {}) =>
  render(<QuestionnaireActions formError={null} submitting={false} onReset={vi.fn()} {...props} />);

describe("QuestionnaireActions", () => {
  test("offers Submit and Reset when nothing is happening", () => {
    const onReset = vi.fn();
    const { getByRole } = renderActions({ onReset });

    expect(getByRole("button", { name: "Submit" })).toBeEnabled();
    expect(getByRole("button", { name: "Submit" })).toHaveAttribute("type", "submit");
    expect(getByRole("status")).toBeEmptyDOMElement();

    fireEvent.click(getByRole("button", { name: "Reset" }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  test("while submitting, disables both buttons and says the answers are being sent", () => {
    const onReset = vi.fn();
    const { getByRole } = renderActions({ submitting: true, onReset });

    expect(getByRole("button", { name: "Loading..." })).toBeDisabled();
    expect(getByRole("button", { name: "Reset" })).toBeDisabled();
    expect(getByRole("status")).toHaveTextContent(SUBMITTING_MESSAGE);

    fireEvent.click(getByRole("button", { name: "Reset" }));
    expect(onReset).not.toHaveBeenCalled();
  });

  test("shows an error as an alert instead of the submitting message", () => {
    const { getByRole } = renderActions({ formError: "Something went wrong", submitting: true });

    expect(getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(getByRole("status")).toBeEmptyDOMElement();
  });
});
