import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import BECKS from "./BECKS";
import * as useBecksFormModule from "../hooks/useBECKSForm";
import * as becksBurnsHelpers from "../utils/becksBurnsHelpers";
import { MemoryRouter, Route, Routes } from "react-router-dom";

type BecksFormReturn = ReturnType<typeof useBecksFormModule.default>;

vi.mock("../components/QuestionnaireForm", () => ({
  default: (props: { onSubmit: () => void; children: React.ReactNode }) => (
    <div data-testid="questionnaire-form">
      <button data-testid="submit-btn" onClick={props.onSubmit}></button>
      {props.children}
    </div>
  ),
}));

vi.mock("../components/modals/FormResetModal", () => ({
  default: (props: { onConfirm: () => void; onCancel: () => void }) => (
    <div data-testid="reset-modal">
      <button data-testid="confirm-btn" onClick={props.onConfirm}></button>
      <button data-testid="cancel-btn" onClick={props.onCancel}></button>
    </div>
  ),
}));

vi.mock("../components/modals/InvalidTokenModal", () => ({
  default: () => <div data-testid="invalid-token-modal" />,
}));

const baseBecksForm: BecksFormReturn = {
  answers: {},
  total: 0,
  formError: null,
  resetModalOpen: false,
  resetModalClosing: false,
  handleChange: vi.fn(),
  handleSubmit: (callback) => callback,
  handleResetClick: vi.fn(),
  confirmReset: vi.fn(),
  cancelReset: vi.fn(),
  handleModalCloseFinished: vi.fn(),
  setFormError: vi.fn(),
  missingIds: [],
};

describe("BECKS component", () => {
  let mockSubmitFn: Mock;
  let mockSetFormError: Mock;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSubmitFn = vi.fn();
    mockSetFormError = vi.fn();

    vi.spyOn(becksBurnsHelpers, "submitFormWithToken").mockImplementation(
      mockSubmitFn
    );
  });

  test("renders InvalidTokenModal when showInvalidTokenModal becomes true", async () => {
    vi.spyOn(becksBurnsHelpers, "submitFormWithToken").mockImplementation(
      (({ setShowInvalidTokenModal }: { setShowInvalidTokenModal: (show: boolean) => void }) => {
        setShowInvalidTokenModal(true);
      }) as never
    );
    vi.spyOn(useBecksFormModule, "default").mockReturnValue(baseBecksForm);

    const { getByTestId, findByTestId } = render(
      <MemoryRouter initialEntries={["/becks/abc123"]}>
        <Routes>
          <Route path="/becks/:token" element={<BECKS />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("submit-btn"));
    expect(await findByTestId("invalid-token-modal")).toBeTruthy();
  });

  test("renders QuestionnaireForm and buttons", () => {
    vi.spyOn(useBecksFormModule, "default").mockReturnValue({
      ...baseBecksForm,
      answers: { 1: 1 },
    });

    const { getByTestId, getByText } = render(
      <MemoryRouter>
        <BECKS />
      </MemoryRouter>
    );

    expect(getByTestId("questionnaire-form")).toBeTruthy();
    expect(getByText("Submit")).toBeTruthy();
    expect(getByText("Reset")).toBeTruthy();
  });

  test("renders formError message", () => {
    vi.spyOn(useBecksFormModule, "default").mockReturnValue({
      ...baseBecksForm,
      formError: "Error message",
    });

    const { getByText, getByRole } = render(
      <MemoryRouter>
        <BECKS />
      </MemoryRouter>
    );

    expect(getByText("Error message")).toBeTruthy();
    expect(getByRole("alert")).toHaveTextContent("Error message");
  });

  test("renders reset modal and calls confirm/cancel", () => {
    const mockConfirm = vi.fn();
    const mockCancel = vi.fn();

    vi.spyOn(useBecksFormModule, "default").mockReturnValue({
      ...baseBecksForm,
      resetModalOpen: true,
      confirmReset: mockConfirm,
      cancelReset: mockCancel,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <BECKS />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("confirm-btn"));
    fireEvent.click(getByTestId("cancel-btn"));

    expect(mockConfirm).toHaveBeenCalled();
    expect(mockCancel).toHaveBeenCalled();
  });

  test("calls submitFormWithToken on valid submit", () => {
    vi.spyOn(useBecksFormModule, "default").mockReturnValue({
      ...baseBecksForm,
      answers: { 1: 2, 2: 3 },
      setFormError: mockSetFormError,
    });

    const { getByTestId } = render(
      <MemoryRouter initialEntries={["/becks/abc123"]}>
        <Routes>
          <Route path="/becks/:token" element={<BECKS />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("submit-btn"));
    expect(mockSubmitFn).toHaveBeenCalled();
  });
});
