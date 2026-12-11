import { render, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ChoiceQuestionnaire from "./ChoiceQuestionnaire";
import * as questionnaireFormHook from "../hooks/useQuestionnaireForm";
import * as submitHelpers from "../utils/submitFormWithToken";
import { unansweredQuestionsMessage, CLEAR_ANSWER_HINT, SUBMITTING_MESSAGE } from "../constants/messages";

const ONE_MISSING = unansweredQuestionsMessage(1);

vi.mock("./QuestionnaireForm", () => ({
  default: (props: { questionnaire: string; onSubmit: () => void; children: React.ReactNode }) => (
    <div data-testid="questionnaire-form" data-questionnaire={props.questionnaire}>
      <button data-testid="submit-btn" onClick={props.onSubmit}></button>
      {props.children}
    </div>
  ),
}));

vi.mock("./modals/FormResetModal", () => ({
  default: (props: { closing: boolean; onConfirm: () => void; onCancel: () => void; onCloseFinished: () => void }) => (
    <div data-testid="reset-modal" data-closing={props.closing ? "true" : "false"}>
      <button data-testid="confirm-btn" onClick={props.onConfirm}></button>
      <button data-testid="cancel-btn" onClick={props.onCancel}></button>
      <button data-testid="close-btn" onClick={props.onCloseFinished}></button>
    </div>
  ),
}));

vi.mock("./modals/InvalidTokenModal", () => ({
  default: () => <div data-testid="invalid-token-modal" />,
}));

const OPTIONS = [
  { value: 0, text: "Not at all" },
  { value: 1, text: "A lot" },
];

const plainItems = [
  { id: 1, prompt: "1.", options: OPTIONS },
  { id: 2, prompt: "2.", options: OPTIONS },
];

const groupedItems = [
  { id: "1", text: "Worry", category: "FEELINGS", options: OPTIONS },
  { id: "2", text: "Panic", category: "FEELINGS", options: OPTIONS },
  { id: "3", text: "Dizziness", category: "SYMPTOMS", options: OPTIONS },
];

const leavingIsQuestioned = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

type FormReturn = ReturnType<typeof questionnaireFormHook.default<string | number, 0 | 1 | 2 | 3>>;

const baseForm: FormReturn = {
  answers: { 1: 1 } as FormReturn["answers"],
  total: 1,
  hasAnswers: true,
  formError: null,
  resetModalOpen: false,
  resetModalClosing: false,
  handleChange: vi.fn(),
  handleSubmit: (callback) => () => callback({ 1: 1, 2: 0 }),
  handleResetClick: vi.fn(),
  confirmReset: vi.fn(),
  cancelReset: vi.fn(),
  handleModalCloseFinished: vi.fn(),
  setFormError: vi.fn(),
  missingIds: [],
};

const submitFn = vi.fn();

const renderPlain = (path = "/BECKS/abc123") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/BECKS/:token"
          element={
            <ChoiceQuestionnaire
              questionnaire="BECKS"
              items={plainItems}
              titleOf={(item) => item.prompt}
              submitFn={submitFn}
            />
          }
        />
      </Routes>
    </MemoryRouter>
  );

const renderGrouped = () =>
  render(
    <MemoryRouter>
      <ChoiceQuestionnaire
        questionnaire="BURNS"
        items={groupedItems}
        titleOf={(item) => `${item.id}: ${item.text}`}
        submitFn={submitFn}
      />
    </MemoryRouter>
  );

describe("ChoiceQuestionnaire", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue(baseForm);
  });

  test("runs the form with the given items and answer values 0 to 3", () => {
    renderPlain();

    expect(questionnaireFormHook.default).toHaveBeenCalledWith(plainItems, [0, 1, 2, 3]);
  });

  test("renders one titled question per item inside the right questionnaire", () => {
    const { getByTestId, getByText, getAllByRole } = renderPlain();

    expect(getByTestId("questionnaire-form")).toHaveAttribute("data-questionnaire", "BECKS");
    expect(getByText("1.")).toBeInTheDocument();
    expect(getByText("2.")).toBeInTheDocument();
    expect(getAllByRole("radiogroup")).toHaveLength(2);
    expect(getAllByRole("radio", { checked: true })).toHaveLength(1);
  });

  test("shows no category headings or extra spacing for items without a category", () => {
    const { container } = renderPlain();

    expect(container.querySelector("h2")).toBeNull();
    expect(container.querySelector(".questionnaire > div")).not.toHaveAttribute("class");
  });

  test("shows each category heading once, above its first question", () => {
    const { getAllByRole, container } = renderGrouped();

    expect(getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["FEELINGS", "SYMPTOMS"]);
    expect(container.querySelector(".questionnaire > div")).toHaveClass("mb-2", "md:mb-6", "sm:mb-4");
    expect(container.querySelector("legend")).toHaveTextContent("1: Worry");
  });

  test("marks unanswered questions", () => {
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue({ ...baseForm, missingIds: [2] });

    const { container } = renderPlain();

    const fieldsets = container.querySelectorAll("fieldset");
    expect(fieldsets[0]).not.toHaveClass("missing");
    expect(fieldsets[1]).toHaveClass("missing");
  });

  test("links each unanswered question to the error message, so screen readers say why it is invalid", () => {
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue({
      ...baseForm,
      missingIds: [2],
      formError: ONE_MISSING,
    });

    const { getByRole } = renderPlain();

    expect(getByRole("radiogroup", { name: "2." })).toHaveAccessibleDescription(ONE_MISSING);
    expect(getByRole("radiogroup", { name: "1." })).not.toHaveAttribute("aria-describedby");
  });

  test("submits the answers with the token and the questionnaire's own submit call", () => {
    const submitSpy = vi.spyOn(submitHelpers, "submitFormWithToken").mockResolvedValue();

    const { getByTestId } = renderPlain();
    fireEvent.click(getByTestId("submit-btn"));

    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({ token: "abc123", answers: { 1: 1, 2: 0 }, submitFn })
    );
  });

  test("shows the invalid link modal when the submit helper reports an invalid token, and stops warning before leaving", async () => {
    vi.spyOn(submitHelpers, "submitFormWithToken").mockImplementation(async ({ setShowInvalidTokenModal }) => {
      setShowInvalidTokenModal(true);
    });

    const { getByTestId, findByTestId } = renderPlain();
    expect(leavingIsQuestioned()).toBe(true);
    fireEvent.click(getByTestId("submit-btn"));

    expect(await findByTestId("invalid-token-modal")).toBeInTheDocument();
    expect(leavingIsQuestioned()).toBe(false);
  });

  test("does not question leaving the page before anything is answered", () => {
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue({ ...baseForm, hasAnswers: false });

    renderPlain();

    expect(leavingIsQuestioned()).toBe(false);
  });

  test("sends the answers once, however often Submit is clicked while waiting", async () => {
    let finish!: (result: { ok: true }) => void;
    submitFn.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { getByTestId, getByRole, findByText } = renderPlain();

    fireEvent.click(getByTestId("submit-btn"));
    fireEvent.click(getByTestId("submit-btn"));
    fireEvent.click(getByTestId("submit-btn"));

    expect(submitFn).toHaveBeenCalledTimes(1);
    expect(await findByText("Loading...")).toBeDisabled();
    expect(getByRole("status")).toHaveTextContent(SUBMITTING_MESSAGE);

    finish({ ok: true });
    await waitFor(() => expect(getByRole("button", { name: "Submit" })).toBeEnabled());
  });

  test("renders the form error as an alert", () => {
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue({ ...baseForm, formError: ONE_MISSING });

    const { getByRole } = renderPlain();

    expect(getByRole("alert")).toHaveTextContent(ONE_MISSING);
  });

  test("wires the reset button and reset modal to the form", () => {
    const form = { ...baseForm, resetModalOpen: true, resetModalClosing: true };
    vi.spyOn(questionnaireFormHook, "default").mockReturnValue(form);

    const { getByTestId, getByText } = renderPlain();
    fireEvent.click(getByText("Reset"));
    fireEvent.click(getByTestId("confirm-btn"));
    fireEvent.click(getByTestId("cancel-btn"));
    fireEvent.click(getByTestId("close-btn"));

    expect(getByTestId("reset-modal")).toHaveAttribute("data-closing", "true");
    expect(form.handleResetClick).toHaveBeenCalled();
    expect(form.confirmReset).toHaveBeenCalled();
    expect(form.cancelReset).toHaveBeenCalled();
    expect(form.handleModalCloseFinished).toHaveBeenCalled();
  });

  test("tells clients on screen how to clear an answer", () => {
    const { getByText } = renderPlain();

    expect(getByText(CLEAR_ANSWER_HINT)).toBeInTheDocument();
  });
});
