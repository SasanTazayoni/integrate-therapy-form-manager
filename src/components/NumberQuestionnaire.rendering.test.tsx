import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { forwardRef, memo } from "react";
import NumberQuestionnaire from "./NumberQuestionnaire";

const rowRenders = vi.hoisted(() => vi.fn());

vi.mock("./NumberQuestion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./NumberQuestion")>();
  type Props = {
    item: { id: number };
    value: number | undefined;
    showError?: boolean;
    onChange: (value: number | undefined) => void;
  };
  const CountingQuestion = memo(
    forwardRef<HTMLInputElement, Props>(({ item, value, showError, onChange }, ref) => {
      rowRenders(item.id);
      return (
        <input
          ref={ref}
          aria-label={`Question ${item.id}`}
          aria-invalid={showError || undefined}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
        />
      );
    })
  );
  return { ...actual, default: CountingQuestion };
});

vi.mock("react-router-dom", () => ({ useParams: () => ({ token: "t" }), useNavigate: () => vi.fn() }));
vi.mock("./QuestionnaireForm", () => ({
  default: ({ onSubmit, children }: { onSubmit: (event: React.FormEvent) => void; children: React.ReactNode }) => (
    <form onSubmit={onSubmit}>{children}</form>
  ),
}));

const items = Array.from({ length: 50 }, (_, index) => ({ id: index + 1, prompt: `Q${index + 1}`, category: "ED" }));

const renderQuestionnaire = () =>
  render(
    <NumberQuestionnaire
      questionnaire="YSQ"
      items={items}
      instructions={null}
      ratingScale={{ title: "Scale", items: [] }}
      submitFn={vi.fn()}
    />
  );

describe("NumberQuestionnaire rendering", () => {
  beforeEach(() => rowRenders.mockClear());

  test("the real question row is memoised, so unchanged rows can be skipped", async () => {
    const { default: Question } = await vi.importActual<typeof import("./NumberQuestion")>("./NumberQuestion");

    expect((Question as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for("react.memo"));
  });

  test("answering one question re-renders only that row, not all of them", () => {
    renderQuestionnaire();
    expect(rowRenders).toHaveBeenCalledTimes(50);
    rowRenders.mockClear();

    fireEvent.change(screen.getByLabelText("Question 7"), { target: { value: "4" } });

    expect(rowRenders.mock.calls).toEqual([[7]]);
  });

  test("after a failed submit, answering a flagged question re-renders just that row", () => {
    renderQuestionnaire();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByLabelText("Question 3")).toHaveAttribute("aria-invalid", "true");
    rowRenders.mockClear();

    fireEvent.change(screen.getByLabelText("Question 3"), { target: { value: "2" } });

    expect(rowRenders.mock.calls).toEqual([[3]]);
    expect(screen.getByLabelText("Question 3")).not.toHaveAttribute("aria-invalid");
  });
});
