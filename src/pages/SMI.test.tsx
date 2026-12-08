import { describe, test, vi, beforeEach, expect, type Mock } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SMI from "../pages/SMI";
import * as useSMIFormHook from "../hooks/useSMIForm";
import * as SMIQuestions from "../components/SMIQuestions";
import SMIItems from "../data/SMIItems";
import * as API from "../api/formsFrontend";
import { Item } from "../data/SMICommon";

vi.mock("../components/SMIQuestions", () => ({
  default: ({
    item,
    value,
    onChange,
    showError = false,
  }: {
    item: Item;
    value: number | undefined;
    onChange: (value: number | undefined) => void;
    showError?: boolean;
  }) => {
    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      if (value === "") {
        onChange(undefined);
      } else {
        const parsedValue = parseInt(value, 10);
        if (!Number.isNaN(parsedValue) && parsedValue >= 1 && parsedValue <= 6) {
          onChange(parsedValue);
        }
      }
    };

    return (
      <div data-testid={`question-wrapper-${String(item.id)}`}>
        <div>{item.id}</div>
        <input
          data-testid={`input-${String(item.id)}`}
          type="number"
          min={1}
          max={6}
          value={value ?? ""}
          onChange={handleChange}
          className={showError ? "error" : ""}
        />
        <div>{item.prompt}</div>
      </div>
    );
  },
}));

vi.mock("../components/modals/InvalidTokenModal", () => ({
  default: () => <div>Invalid Token</div>,
}));

vi.mock("../components/modals/FormResetModal", () => ({
  default: ({
    onConfirm,
    onCancel,
    onCloseFinished,
  }: {
    onConfirm: () => void;
    onCancel: () => void;
    onCloseFinished: () => void;
  }) => (
    <div>
      Reset Modal
      <button data-testid="reset-confirm" onClick={onConfirm}>
        Confirm
      </button>
      <button data-testid="reset-cancel" onClick={onCancel}>
        Cancel
      </button>
      <button data-testid="reset-close-finished" onClick={onCloseFinished}>
        Close Finished
      </button>
    </div>
  ),
}));

vi.mock("../components/SMIInstructions", () => ({
  default: () => <div>Instructions</div>,
}));

vi.mock("../components/Button", () => ({
  default: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    children: React.ReactNode;
  }) => <button {...props}>{children}</button>,
}));

vi.mock("../components/QuestionnaireForm", () => ({
  default: ({
    onSubmit,
    children,
  }: {
    onSubmit: () => void;
    children: React.ReactNode;
  }) => (
    <div>
      {children}
      <button data-testid="mock-submit" onClick={onSubmit}>
        Submit
      </button>
    </div>
  ),
}));

let mockedUseParams = vi.fn(() => ({ token: "dummy-token" as string | undefined }));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: () => mockedUseParams(),
    useNavigate: () => vi.fn(),
  };
});

vi.mock("../components/RatingScaleTooltip", () => ({
  default: ({
    title,
    items,
  }: {
    title: string;
    items: string[];
  }) => (
    <div data-testid="rating-scale-tooltip" data-title={title}>
      {items.map((item, index) => (
        <div key={index}>{item}</div>
      ))}
    </div>
  ),
}));

type SMIFormReturn = ReturnType<typeof useSMIFormHook.default>;

const baseSMIForm: SMIFormReturn = {
  answers: {},
  total: 0,
  formError: "",
  missingIds: [],
  resetModalOpen: false,
  resetModalClosing: false,
  handleChange: vi.fn(),
  handleSubmit: (callback) => callback as unknown as (event: React.FormEvent) => void,
  handleResetClick: vi.fn(),
  confirmReset: vi.fn(),
  cancelReset: vi.fn(),
  handleModalCloseFinished: vi.fn(),
  setFormError: vi.fn(),
};

describe("SMI Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseParams = vi.fn(() => ({ token: "dummy-token" as string | undefined }));
  });

  test("renders InvalidTokenModal when INVALID_TOKEN returned on submit", async () => {
    vi.spyOn(API, "submitSMIForm").mockResolvedValue({
      ok: false,
      code: "INVALID_TOKEN",
    } as never);
    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("mock-submit"));
    expect(await findByText("Invalid Token")).toBeInTheDocument();
  });

  test("renders questions and instructions when token is valid", () => {
    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByText, getAllByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    expect(getByText("Instructions")).toBeInTheDocument();
    expect(getAllByTestId(/^question-wrapper-/).length).toBeGreaterThan(0);
  });

  test("calls onValidSubmit and handles success", async () => {
    const submitSMIForm = vi
      .spyOn(API, "submitSMIForm")
      .mockResolvedValue({ ok: true } as never);

    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("mock-submit"));

    await waitFor(() => {
      expect(submitSMIForm).toHaveBeenCalledWith({
        token: "dummy-token",
        answers: baseSMIForm.answers,
      });
    });
  });

  test("opens and confirms reset modal", () => {
    const confirmReset = vi.fn();
    const cancelReset = vi.fn();
    const handleModalCloseFinished = vi.fn();

    vi.spyOn(useSMIFormHook, "default").mockReturnValue({
      ...baseSMIForm,
      resetModalOpen: true,
      confirmReset,
      cancelReset,
      handleModalCloseFinished,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("reset-confirm"));
    expect(confirmReset).toHaveBeenCalled();

    fireEvent.click(getByTestId("reset-cancel"));
    expect(cancelReset).toHaveBeenCalled();

    fireEvent.click(getByTestId("reset-close-finished"));
    expect(handleModalCloseFinished).toHaveBeenCalled();
  });

  test("onValidSubmit sets form error when token is missing", async () => {
    mockedUseParams = vi.fn(() => ({ token: undefined }));

    const setFormError = vi.fn();

    vi.spyOn(useSMIFormHook, "default").mockReturnValue({
      ...baseSMIForm,
      setFormError,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("mock-submit"));

    await waitFor(() => {
      expect(setFormError).toHaveBeenCalledWith("Token missing");
    });
  });

  test("onValidSubmit handles non-token submission errors", async () => {
    const setFormError = vi.fn();

    vi.spyOn(useSMIFormHook, "default").mockReturnValue({
      ...baseSMIForm,
      setFormError,
    });

    vi.spyOn(API, "submitSMIForm").mockResolvedValue({
      ok: false,
      code: "SOME_OTHER_ERROR",
      error: "Something went wrong",
    } as never);

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("mock-submit"));

    await waitFor(() => {
      expect(setFormError).toHaveBeenCalledWith("Something went wrong");
    });

    setFormError.mockClear();

    vi.spyOn(API, "submitSMIForm").mockResolvedValue({
      ok: false,
      code: "SOME_OTHER_ERROR",
      error: undefined,
    } as never);

    fireEvent.click(getByTestId("mock-submit"));

    await waitFor(() => {
      expect(setFormError).toHaveBeenCalledWith("Failed to submit the SMI form.");
    });
  });

  test("renders formError message when formError is set", () => {
    vi.spyOn(useSMIFormHook, "default").mockReturnValue({
      ...baseSMIForm,
      formError: "Test error message",
      handleSubmit: vi.fn(),
    });

    const { getByText, getByRole } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    expect(getByText("Test error message")).toBeInTheDocument();
    expect(getByText("Test error message")).toHaveClass("text-red-600 font-bold");
    expect(getByRole("alert")).toHaveTextContent("Test error message");
  });

  test("calls handleChange when SMIQuestion input changes", () => {
    const handleChange = vi.fn();

    vi.spyOn(useSMIFormHook, "default").mockReturnValue({
      ...baseSMIForm,
      handleChange,
      handleSubmit: vi.fn(),
    });

    const { getAllByRole } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    const inputs = getAllByRole("spinbutton");
    expect(inputs.length).toBeGreaterThan(0);
    const firstInput = inputs[0]!;
    fireEvent.change(firstInput, { target: { value: "3" } });
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(expect.anything(), 3);
  });

  test("ArrowDown focuses the next SMI question input", () => {
    const questionRefs: { focus: Mock }[] = [];

    const renderSpy = vi
      .spyOn(SMIQuestions, "default")
      .mockImplementation(
        (({ item, onArrowDown, ref }: {
          item: Item;
          onArrowDown?: () => void;
          ref?: (element: { focus: () => void } | null) => void;
        }) => {
          const inputRef = { focus: vi.fn() };
          if (ref) ref(inputRef);
          questionRefs.push(inputRef);

          return (
            <div
              data-testid={`question-${item.id}`}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") onArrowDown?.();
              }}
            >
              {item.prompt}
            </div>
          );
        }) as never
      );

    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    const firstInput = getByTestId(`question-${SMIItems[0]!.id}`);
    fireEvent.keyDown(firstInput, { key: "ArrowDown" });

    const secondRef = questionRefs[1];
    if (secondRef) {
      expect(secondRef.focus).toHaveBeenCalled();
    }

    renderSpy.mockRestore();
  });

  test("ignores null and repeated refs, so ArrowDown still reaches the next question", () => {
    const questionRefs: { focus: Mock }[] = [];

    const renderSpy = vi
      .spyOn(SMIQuestions, "default")
      .mockImplementation(
        (({ item, onArrowDown, ref }: {
          item: Item;
          onArrowDown?: () => void;
          ref?: (element: { focus: () => void } | null) => void;
        }) => {
          const inputRef = { focus: vi.fn() };
          ref?.(null);
          ref?.(inputRef);
          ref?.(inputRef);
          questionRefs.push(inputRef);

          return (
            <div
              data-testid={`question-${item.id}`}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") onArrowDown?.();
              }}
            >
              {item.prompt}
            </div>
          );
        }) as never
      );

    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    fireEvent.keyDown(getByTestId(`question-${SMIItems[0]!.id}`), { key: "ArrowDown" });

    expect(questionRefs[0]!.focus).not.toHaveBeenCalled();
    expect(questionRefs[1]!.focus).toHaveBeenCalledTimes(1);

    renderSpy.mockRestore();
  });

  test("ArrowUp focuses the previous SMI question input", () => {
    const questionRefs: { focus: Mock }[] = [];

    const renderSpy = vi
      .spyOn(SMIQuestions, "default")
      .mockImplementation(
        (({ item, onArrowUp, ref }: {
          item: Item;
          onArrowUp?: () => void;
          ref?: (element: { focus: () => void } | null) => void;
        }) => {
          const inputRef = { focus: vi.fn() };
          if (ref) ref(inputRef);
          questionRefs.push(inputRef);

          return (
            <div
              data-testid={`question-${item.id}`}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp") onArrowUp?.();
              }}
            >
              {item.prompt}
            </div>
          );
        }) as never
      );

    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    const secondInput = getByTestId(`question-${SMIItems[1]!.id}`);
    fireEvent.keyDown(secondInput, { key: "ArrowUp" });

    const firstRef = questionRefs[0];
    if (firstRef) {
      expect(firstRef.focus).toHaveBeenCalled();
    }

    renderSpy.mockRestore();
  });

  test("renders RatingScaleTooltip with correct items", () => {
    vi.spyOn(useSMIFormHook, "default").mockReturnValue(baseSMIForm);

    const { getByTestId, getByText } = render(
      <MemoryRouter>
        <SMI />
      </MemoryRouter>
    );

    const tooltip = getByTestId("rating-scale-tooltip");
    expect(tooltip).toBeInTheDocument();
    expect(tooltip.dataset.title).toBe("SMI Frequency Scale");
    expect(getByText("1 = Never or Almost Never")).toBeInTheDocument();
    expect(getByText("6 = All of the time")).toBeInTheDocument();
  });
});
