import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, waitFor, screen } from "@testing-library/react";
import NumberQuestionnaire from "./NumberQuestionnaire";
import { unansweredQuestionsMessage } from "../constants/messages";
import type { SubmitAnswers } from "../api/formsFrontend";

const navigate = vi.fn();
const route = vi.hoisted(() => ({ token: "token-123" as string | undefined }));

vi.mock("react-router-dom", () => ({
  useParams: () => ({ token: route.token }),
  useNavigate: () => navigate,
}));

vi.mock("./QuestionnaireForm", () => ({
  default: ({ onSubmit, children }: { onSubmit: (event: React.FormEvent) => void; children: React.ReactNode }) => (
    <form aria-label="questionnaire" onSubmit={onSubmit}>
      {children}
    </form>
  ),
}));

vi.mock("./modals/InvalidTokenModal", () => ({
  default: () => <div>This form is not available</div>,
}));

vi.mock("./modals/FormResetModal", () => ({
  default: ({
    onConfirm,
    onCancel,
    onCloseFinished,
    closing,
  }: {
    onConfirm: () => void;
    onCancel: () => void;
    onCloseFinished: () => void;
    closing: boolean;
  }) => (
    <div role="dialog" aria-label="Reset form" data-closing={String(closing)}>
      <button onClick={onConfirm}>Yes, reset</button>
      <button onClick={onCancel}>Keep answers</button>
      <button onClick={onCloseFinished}>Close finished</button>
    </div>
  ),
}));

const items = [
  { id: 1, prompt: "First question", category: "ED" },
  { id: 2, prompt: "Second question", category: "AB" },
  { id: 3, prompt: "Third question", category: "AB" },
];

const renderQuestionnaire = (submitFn: SubmitAnswers = vi.fn().mockResolvedValue({ ok: true, data: { message: "ok" } })) => {
  render(
    <NumberQuestionnaire
      questionnaire="YSQ"
      items={items}
      instructions={<p>Answer every question</p>}
      ratingScale={{ title: "Test Rating Scale", items: ["1 - never", "6 - always"] }}
      submitFn={submitFn}
    />
  );
  return submitFn;
};

const inputs = () => screen.getAllByRole("spinbutton") as HTMLInputElement[];
const answerAll = (value = "4") => inputs().forEach((input) => fireEvent.change(input, { target: { value } }));
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Submit" }));

describe("NumberQuestionnaire", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    route.token = "token-123";
  });

  test("shows the instructions, the rating scale button and one named answer box per question, in order", () => {
    renderQuestionnaire();

    expect(screen.getByText("Answer every question")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show Test Rating Scale" })).toBeInTheDocument();
    expect(inputs().map((input) => input.getAttribute("data-testid"))).toEqual(["input-1", "input-2", "input-3"]);
    expect(screen.getByRole("spinbutton", { name: "Question 2 Second question" })).toBeInTheDocument();
  });

  test("sends every answer with the link's token, then shows the submitted page", async () => {
    const submitFn = renderQuestionnaire();
    answerAll("5");

    submit();

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/submitted"));
    expect(submitFn).toHaveBeenCalledTimes(1);
    expect(submitFn).toHaveBeenCalledWith({ token: "token-123", answers: { 1: 5, 2: 5, 3: 5 } });
  });

  test("refuses to send an incomplete form, and marks only the unanswered questions", () => {
    const submitFn = renderQuestionnaire();
    fireEvent.change(inputs()[0]!, { target: { value: "2" } });

    submit();

    expect(screen.getByRole("alert")).toHaveTextContent("2 questions still need an answer");
    expect(inputs().map((input) => input.getAttribute("aria-invalid"))).toEqual([null, "true", "true"]);
    expect(inputs()[0]).not.toHaveAttribute("aria-describedby");
    expect(inputs()[1]).toHaveAccessibleDescription(unansweredQuestionsMessage(2));
    expect(inputs()[2]).toHaveAccessibleDescription(unansweredQuestionsMessage(2));
    expect(submitFn).not.toHaveBeenCalled();

    fireEvent.change(inputs()[1]!, { target: { value: "3" } });
    expect(inputs()[1]).not.toHaveAttribute("aria-describedby");
    expect(screen.getByRole("alert")).toHaveTextContent("1 question still needs an answer");
  });

  test("takes the client to the first unanswered question, every time Submit finds gaps", () => {
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    renderQuestionnaire();
    fireEvent.change(inputs()[0]!, { target: { value: "2" } });

    submit();

    expect(inputs()[1]).toHaveFocus();
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.contexts[0]).toBe(inputs()[1]);
    expect(scrolled).toHaveBeenCalledWith({ block: "center" });

    fireEvent.change(inputs()[1]!, { target: { value: "2" } });
    inputs()[0]!.focus();
    submit();

    expect(inputs()[2]).toHaveFocus();
    fireEvent.change(inputs()[0]!, { target: { value: "5" } });
    expect(inputs()[2]).toHaveFocus();
    scrolled.mockRestore();
  });

  test("questions leaving the page once anything is answered, but not before", () => {
    const leavingIsQuestioned = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    renderQuestionnaire();
    expect(leavingIsQuestioned()).toBe(false);

    fireEvent.change(inputs()[0]!, { target: { value: "2" } });

    expect(leavingIsQuestioned()).toBe(true);
  });

  test("shows the unavailable-form screen when the server says the link is no longer valid", async () => {
    renderQuestionnaire(vi.fn().mockResolvedValue({ ok: false, error: "gone", code: "INVALID_TOKEN" }));
    answerAll();

    submit();

    expect(await screen.findByText("This form is not available")).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  test("shows any other server error and keeps the answers so the client can try again", async () => {
    renderQuestionnaire(vi.fn().mockResolvedValue({ ok: false, error: "Server unavailable" }));
    answerAll("3");

    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(inputs().map((input) => input.value)).toEqual(["3", "3", "3"]);
  });

  test("reports a missing token instead of sending anything", async () => {
    route.token = undefined;
    const submitFn = renderQuestionnaire();
    answerAll();

    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Token missing");
    expect(submitFn).not.toHaveBeenCalled();
  });

  test("the down and up arrow keys move between questions, and stop at the ends", () => {
    renderQuestionnaire();
    const [first, second, third] = inputs();

    first!.focus();
    fireEvent.keyDown(first!, { key: "ArrowDown" });
    expect(second).toHaveFocus();

    fireEvent.keyDown(second!, { key: "ArrowDown" });
    fireEvent.keyDown(third!, { key: "ArrowDown" });
    expect(third).toHaveFocus();

    fireEvent.keyDown(third!, { key: "ArrowUp" });
    expect(second).toHaveFocus();

    fireEvent.keyDown(second!, { key: "ArrowUp" });
    fireEvent.keyDown(first!, { key: "ArrowUp" });
    expect(first).toHaveFocus();
  });

  test("Reset asks first; confirming clears every answer and closing removes the dialog", () => {
    renderQuestionnaire();
    answerAll("6");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, reset" }));

    expect(inputs().map((input) => input.value)).toEqual(["", "", ""]);
    expect(screen.getByRole("dialog", { name: "Reset form" })).toHaveAttribute("data-closing", "true");

    fireEvent.click(screen.getByRole("button", { name: "Close finished" }));
    expect(screen.queryByRole("dialog", { name: "Reset form" })).toBeNull();
  });

  test("choosing to keep the answers leaves them untouched", () => {
    renderQuestionnaire();
    answerAll("2");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep answers" }));

    expect(inputs().map((input) => input.value)).toEqual(["2", "2", "2"]);
  });
});
