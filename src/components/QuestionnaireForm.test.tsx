import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor, fireEvent, screen } from "@testing-library/react";
import QuestionnaireForm from "./QuestionnaireForm";
import { questionnaireFormReducer as reducer } from "../utils/questionnaireFormReducer";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import * as api from "../api/formsFrontend";
import type { FormType } from "../../backend/data/formTypes";
import { DETAILS_ALREADY_SAVED_NOTICE, EMPTY_CLIENT_DETAILS_MESSAGE, MISSING_NAME_MESSAGE, MISSING_DOB_MESSAGE } from "../constants/messages";
import { ERROR_FADE_END_MS, ERROR_FADE_START_MS, MODAL_CLOSE_DURATION_MS } from "../constants/timings";

const TEST_FORM = "TEST_FORM" as FormType;

vi.spyOn(api, "validateFormToken").mockResolvedValue({
  ok: false,
  error: "Invalid token",
});


vi.mock("./modals/InvalidTokenModal", () => ({
  default: () => (
    <div data-testid="mock-invalid-token">
      <h2>Invalid Form</h2>
    </div>
  ),
}));

vi.mock("./modals/ClientInfoModal", () => ({
  default: ({
    name,
    dob,
    error,
    errorFading,
    closing,
    onSubmit,
    onNameChange,
    onDobChange,
  }: {
    name: string;
    dob: string;
    error?: string;
    errorFading?: boolean;
    closing?: boolean;
    onSubmit: () => void;
    onNameChange: (value: string) => void;
    onDobChange: (value: string) => void;
  }) => (
    <div
      role="dialog"
      aria-label="Your information"
      data-closing={String(closing)}
      data-error-fading={String(errorFading)}
    >
      <input
        data-testid="modal-name"
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
      />
      <input
        data-testid="modal-dob"
        value={dob}
        onChange={(event) => onDobChange(event.target.value)}
      />
      {error && <span data-testid="client-info-error">{error}</span>}
      <button onClick={onSubmit}>Submit</button>
    </div>
  ),
}));

beforeEach(() => {
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
});

afterEach(() => {
  const modalRoot = document.getElementById("modal-root");
  if (modalRoot) document.body.removeChild(modalRoot);
});

describe("QuestionnaireForm component", () => {
  const mockToken = "token-without-client-info";

  test("should return the same state for unknown actions", () => {
    const initialState = { status: "loading" } as const;
    const action = { type: "UNKNOWN" };
    expect(reducer(initialState, action as Parameters<typeof reducer>[1])).toEqual(initialState);
  });

  test("should handle INVALID action", () => {
    const initialState = { status: "loading" } as const;
    const action = { type: "INVALID" } as const;
    const expectedState = { status: "error" };
    expect(reducer(initialState, action)).toEqual(expectedState);
  });

  test("should handle VALID action", () => {
    const initialState = { status: "loading" } as const;
    const action = { type: "VALID" } as const;
    const expectedState = { status: "valid" };
    expect(reducer(initialState, action)).toEqual(expectedState);
  });

  test("names the browser tab after the questionnaire", () => {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm questionnaire="SMI" token="dummy-token">
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    render(<RouterProvider router={router} />);

    expect(document.title).toBe("Schema Mode Inventory (SMI) | Integrate Therapy");
  });

  test("shows loader when state is loading", () => {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="dummy-token"
            >
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { container } = render(<RouterProvider router={router} />);

    const loader = container.querySelector(".animate-spin");
    expect(screen.getByRole("status")).toHaveTextContent("Loading form…");
    expect(loader).toHaveAttribute("aria-hidden", "true");
    expect(loader).not.toBeNull();

    const childDivs = Array.from(container.querySelectorAll("div"));
    const childContent = childDivs.find(
      (element) => element.textContent === "Child Content"
    );
    expect(childContent).toBeUndefined();
  });

  test("shows InvalidTokenModal when validateFormToken fails", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: false,
      error: "Invalid token",
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="bad-token"
            >
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { container } = render(<RouterProvider router={router} />);

    await waitFor(() => {
      const modal = container.querySelector("h2");
      expect(modal?.textContent).toBe("Invalid Form");
      const loader = container.querySelector(".animate-spin");
      expect(loader).toBeNull();
    });
  });

  test("renders children and does not show loader for valid token", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "John Doe", dob: "1990-01-01" },
      },
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="valid-token"
            >
              <div data-testid="child-content">Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { container } = render(<RouterProvider router={router} />);

    await waitFor(() => {
      const loader = container.querySelector(".animate-spin");
      expect(loader).toBeNull();
      const child = container.querySelector('[data-testid="child-content"]');
      expect(child).not.toBeNull();
      expect(child!.textContent).toBe("Child Content");
    });
  });

  test("opens ClientInfoModal if client has no name or dob", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token={mockToken}
            >
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(<RouterProvider router={router} />);

    await waitFor(() => {
      const modal = screen.getByRole("dialog", { name: "Your information" });
      expect(modal).toBeTruthy();
      expect(getByTestId("modal-name").textContent).toBe("");
      expect(getByTestId("modal-dob").textContent).toBe("");
    });
  });

  test("updates client info modal state when typing name and dob", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token-missing-info"
            >
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(<RouterProvider router={router} />);
    const modal = await screen.findByRole("dialog", { name: "Your information" });
    expect(modal).toBeTruthy();
    const nameInput = getByTestId("modal-name") as HTMLInputElement;
    const dobInput = getByTestId("modal-dob") as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Jane Doe" } });
    expect(nameInput.value).toBe("Jane Doe");
    fireEvent.change(dobInput, { target: { value: "2000-12-31" } });
    expect(dobInput.value).toBe("2000-12-31");
  });

  test("error fades then clears in ClientInfoModal", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });
    vi.spyOn(api, "updateClientInfo").mockResolvedValue({ ok: true, data: { message: "Details saved" } });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token"
            >
              <div>Child</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId, queryByTestId } = render(
      <RouterProvider router={router} />
    );

    const modal = await screen.findByRole("dialog", { name: "Your information" });
    fireEvent.click(modal.querySelector("button")!);
    const errorEl = await waitFor(() => getByTestId("client-info-error"));
    expect(errorEl.textContent).toBe(EMPTY_CLIENT_DETAILS_MESSAGE);
    expect(modal).toHaveAttribute("data-error-fading", "false");

    await new Promise((resolve) => setTimeout(resolve, ERROR_FADE_START_MS + 100));
    expect(getByTestId("client-info-error")).toBeTruthy();
    expect(modal).toHaveAttribute("data-error-fading", "true");
    await new Promise((resolve) => setTimeout(resolve, ERROR_FADE_END_MS - ERROR_FADE_START_MS));

    await waitFor(() => {
      expect(queryByTestId("client-info-error")).toBeNull();
    });
  });

  test("shows correct validation errors in ClientInfoModal", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token"
            >
              <div>Child</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(<RouterProvider router={router} />);
    const modal = await screen.findByRole("dialog", { name: "Your information" });
    const nameInput = getByTestId("modal-name") as HTMLInputElement;
    const dobInput = getByTestId("modal-dob") as HTMLInputElement;
    const submitBtn = modal.querySelector("button")!;

    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.change(dobInput, { target: { value: "" } });
    fireEvent.click(submitBtn);
    let errorEl = await waitFor(() => getByTestId("client-info-error"));
    expect(errorEl.textContent).toBe(EMPTY_CLIENT_DETAILS_MESSAGE);

    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.change(dobInput, { target: { value: "2000-01-01" } });
    fireEvent.click(submitBtn);
    errorEl = await waitFor(() => getByTestId("client-info-error"));
    expect(errorEl.textContent).toBe(MISSING_NAME_MESSAGE);

    fireEvent.change(nameInput, { target: { value: "Jane Doe" } });
    fireEvent.change(dobInput, { target: { value: "" } });
    fireEvent.click(submitBtn);
    errorEl = await waitFor(() => getByTestId("client-info-error"));
    expect(errorEl.textContent).toBe(MISSING_DOB_MESSAGE);
  });

  test("shows API error if updateClientInfo fails", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });

    vi.spyOn(api, "updateClientInfo").mockResolvedValue({
      ok: false,
      error: "Server rejected update",
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token"
            >
              <div>Child</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(<RouterProvider router={router} />);
    const modal = await screen.findByRole("dialog", { name: "Your information" });

    fireEvent.change(getByTestId("modal-name"), {
      target: { value: "John Doe" },
    });
    fireEvent.change(getByTestId("modal-dob"), {
      target: { value: "1990-01-01" },
    });

    fireEvent.click(modal.querySelector("button")!);
    const errorEl = await waitFor(() => getByTestId("client-info-error"));
    expect(errorEl.textContent).toBe("Server rejected update");
  });

  test("closes modal after successful client info submission", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: TEST_FORM,
        client: { name: "", dob: "" },
      },
    });

    vi.spyOn(api, "updateClientInfo").mockResolvedValue({ ok: true, data: { message: "Details saved" } });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token"
            >
              <div>Child</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(
      <RouterProvider router={router} />
    );
    const modal = await screen.findByRole("dialog", { name: "Your information" });
    expect(modal).toHaveAttribute("data-closing", "false");
    fireEvent.change(getByTestId("modal-name"), {
      target: { value: "John Doe" },
    });
    fireEvent.change(getByTestId("modal-dob"), {
      target: { value: "1990-01-01" },
    });
    fireEvent.click(modal.querySelector("button")!);

    await waitFor(() => expect(modal).toHaveAttribute("data-closing", "true"));
    expect(screen.getByRole("dialog", { name: "Your information" })).toBe(modal);

    await new Promise((resolve) => setTimeout(resolve, MODAL_CLOSE_DURATION_MS + 100));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("closes the details box with a note when the details were already saved from another tab", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: { questionnaire: TEST_FORM, client: { name: "", dob: "" } },
    });
    vi.spyOn(api, "updateClientInfo").mockResolvedValue({
      ok: false,
      error: "Your details are already saved.",
      status: 409,
      code: "DETAILS_ALREADY_SAVED",
    });
    const router = createMemoryRouter(
      [{ path: "/", element: <QuestionnaireForm questionnaire={TEST_FORM} token="token"><div>Child</div></QuestionnaireForm> }],
      { initialEntries: ["/"] }
    );

    const { getByTestId, queryByTestId } = render(<RouterProvider router={router} />);
    const modal = await screen.findByRole("dialog", { name: "Your information" });
    fireEvent.change(getByTestId("modal-name"), { target: { value: "John Doe" } });
    fireEvent.change(getByTestId("modal-dob"), { target: { value: "1990-01-01" } });
    fireEvent.click(modal.querySelector("button")!);

    await waitFor(() => expect(modal).toHaveAttribute("data-closing", "true"));
    expect(queryByTestId("client-info-error")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(DETAILS_ALREADY_SAVED_NOTICE);

    await new Promise((resolve) => setTimeout(resolve, MODAL_CLOSE_DURATION_MS + 100));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Child")).toBeInTheDocument();
  });

  test("shows no saved-details note after an ordinary save", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: { questionnaire: TEST_FORM, client: { name: "", dob: "" } },
    });
    vi.spyOn(api, "updateClientInfo").mockResolvedValue({ ok: true, data: { message: "Details saved" } });
    const router = createMemoryRouter(
      [{ path: "/", element: <QuestionnaireForm questionnaire={TEST_FORM} token="token"><div>Child</div></QuestionnaireForm> }],
      { initialEntries: ["/"] }
    );

    const { getByTestId } = render(<RouterProvider router={router} />);
    const modal = await screen.findByRole("dialog", { name: "Your information" });
    fireEvent.change(getByTestId("modal-name"), { target: { value: "John Doe" } });
    fireEvent.change(getByTestId("modal-dob"), { target: { value: "1990-01-01" } });
    fireEvent.click(modal.querySelector("button")!);

    await waitFor(() => expect(modal).toHaveAttribute("data-closing", "true"));
    expect(screen.queryByText(DETAILS_ALREADY_SAVED_NOTICE)).toBeNull();
  });

  test("dispatches INVALID immediately if no token is provided", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm questionnaire={TEST_FORM}>
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { getByText, container } = render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(container.querySelector("h2")?.textContent).toBe("Invalid Form");
    });

    expect(() => getByText("Child Content")).toThrow();
  });

  test("shows the invalid form modal when the token is valid but for a different questionnaire", async () => {
    vi.spyOn(api, "validateFormToken").mockResolvedValue({
      ok: true,
      data: {
        questionnaire: "OTHER_FORM" as FormType,
        client: { name: "John Doe", dob: "1990-01-01" },
      },
    });

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm
              questionnaire={TEST_FORM}
              token="token-fallback-mismatch"
            >
              <div>Child Content</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { container } = render(<RouterProvider router={router} />);

    await waitFor(() => {
      const modal = container.querySelector("h2");
      expect(modal?.textContent).toBe("Invalid Form");
    });
  });

  test("does nothing if component unmounts before validateFormToken resolves", async () => {
    let resolveToken!: (result: Awaited<ReturnType<typeof api.validateFormToken>>) => void;
    vi.spyOn(api, "validateFormToken").mockImplementation(
      () => new Promise((resolve) => { resolveToken = resolve; })
    );

    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <QuestionnaireForm questionnaire={TEST_FORM} token="valid-token">
              <div>Child</div>
            </QuestionnaireForm>
          ),
        },
      ],
      { initialEntries: ["/"] }
    );

    const { unmount } = render(<RouterProvider router={router} />);
    unmount();

    resolveToken({
      ok: true,
      data: { questionnaire: TEST_FORM, client: { name: "John", dob: "1990-01-01" } },
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
  });
});
