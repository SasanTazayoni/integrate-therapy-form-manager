import { statefulClientContext } from "../testUtils/statefulClientContext";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import {
  describe,
  test,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
} from "vitest";
import { render, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";
import * as ClientContextModule from "../context/ClientContext";
import * as formsApi from "../api/formsFrontend";
import * as clientsApi from "../api/clientsFrontend";
import truncateEmail from "../utils/truncateEmail";
import { FORM_TYPES } from "../constants/formTypes";

vi.mock("../context/ClientContext", () => ({
  useClientContext: vi.fn(),
}));

vi.mock("../api/formsFrontend", () => ({
  sendFormToken: vi.fn(),
  revokeFormToken: vi.fn(),
}));

vi.mock("../api/clientsFrontend", () => ({
  fetchClientStatus: vi.fn(),
}));

vi.mock("react-dom", async () => {
  const actual = await vi.importActual("react-dom");
  return {
    ...(actual as object),
    createPortal: (node: React.ReactNode) => node,
  };
});

beforeAll(() => {
  storeTestToken();
  vi.clearAllMocks();
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
  vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: true, data: {} as never });
});

afterAll(() => {
  clearToken();
  const modalRoot = document.getElementById("modal-root");
  if (modalRoot) document.body.removeChild(modalRoot);
});

describe("Dashboard - handleSendForm", () => {
  const setEmailMock = vi.fn();
  const setClientFormsStatusMock = vi.fn();
  const FORM_TYPE = FORM_TYPES[2];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));
  });

  test("button does nothing if clientFormsStatus is missing", async () => {
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "test@example.com",
      clientFormsStatus: null,
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { findByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const sendButton = await findByTestId(`send-${FORM_TYPE}-button`);
    await userEvent.click(sendButton);
    expect(formsApi.sendFormToken).not.toHaveBeenCalled();
  });

  test("button does nothing if confirmedEmail is missing", async () => {
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: { exists: true, clientStatus: "active" as const, forms: { [FORM_TYPE]: {} as never } as never },
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { findByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const sendButton = await findByTestId(`send-${FORM_TYPE}-button`);
    await userEvent.click(sendButton);
    expect(formsApi.sendFormToken).not.toHaveBeenCalled();
  });

  test("calls sendFormToken with normalized email and prevents double-send", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 1,
      forms: {
        [FORM_TYPE]: { submitted: false, activeToken: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendFormToken).mockResolvedValue({ ok: true, data: {} as never });

    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: mockEmail } });
    const checkButton = getByTestId("check-button");
    fireEvent.click(checkButton);

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
      const successMessage = getByTestId("success-message");
      expect(successMessage).toHaveTextContent(
        `Retrieved data successfully for ${truncateEmail(normalizedEmail)}`
      );
    });

    const sendButton = getByTestId(`send-${FORM_TYPE}-button`);
    fireEvent.click(sendButton);
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(formsApi.sendFormToken).toHaveBeenCalledTimes(1);
      expect(formsApi.sendFormToken).toHaveBeenCalledWith(
        normalizedEmail,
        FORM_TYPE
      );
    });
  });

  test("sets error and resets activeToken if sendFormToken fails", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const FORM_TYPE_LOCAL = FORM_TYPES[2];

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 1,
      forms: {
        [FORM_TYPE_LOCAL]: { submitted: false, activeToken: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    const errorMessage = "Network error";
    vi.mocked(formsApi.sendFormToken).mockResolvedValue({
      ok: false,
      data: { error: errorMessage },
    });

    const setClientFormsStatusSpy = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: setClientFormsStatusSpy,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: mockEmail } });
    const checkButton = getByTestId("check-button");
    fireEvent.click(checkButton);

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
    });

    const sendButton = getByTestId(`send-${FORM_TYPE_LOCAL}-button`);
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(formsApi.sendFormToken).toHaveBeenCalledWith(
        normalizedEmail,
        FORM_TYPE_LOCAL
      );

      const errorMessageEl = getByTestId("error-message");
      expect(errorMessageEl).toHaveTextContent(errorMessage);
      const setClientFormsStatusCalls = setClientFormsStatusSpy.mock.calls;
      const lastCall =
        setClientFormsStatusCalls[setClientFormsStatusCalls.length - 1]!;
      const updatedStatus = lastCall[0] as { forms: Record<string, { activeToken: boolean }> };
      expect(updatedStatus.forms[FORM_TYPE_LOCAL]!.activeToken).toBe(false);
    });
  });

  test("shows fallback error and resets activeToken if sendFormToken fails without error message", async () => {
    const mockEmail = "test@example.com";
    const FORM_TYPE_LOCAL = "YSQ";

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        inactive: false,
        formsCompleted: 2,
        forms: {
          [FORM_TYPE_LOCAL]: { submitted: false, activeToken: false },
        } as never,
      },
    });

    vi.mocked(formsApi.sendFormToken).mockResolvedValue({
      ok: false,
      data: { error: "" },
    });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(mockEmail)
    );

    const sendButton = getByTestId(`send-${FORM_TYPE_LOCAL}-button`);
    fireEvent.click(sendButton);
    await findByText(`Failed to send ${FORM_TYPE_LOCAL} form`);
    expect(sendButton).not.toBeDisabled();
  });

  test("keeps the current status when the refresh after sending a form fails", async () => {
    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 0,
      forms: { [FORM_TYPE]: { submitted: false, activeToken: false } } as never,
    };
    vi.mocked(clientsApi.fetchClientStatus)
      .mockResolvedValueOnce({ ok: true, data: mockClientStatus })
      .mockResolvedValueOnce({ ok: false, data: { error: "Refresh failed" } } as never);
    vi.mocked(formsApi.sendFormToken).mockResolvedValue({ ok: true, data: {} as never });

    const setClientFormsStatusLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: setClientFormsStatusLocal,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { getByTestId, queryByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    await waitFor(() => expect(getByTestId("success-message")).toBeInTheDocument());

    fireEvent.click(getByTestId(`send-${FORM_TYPE}-button`));

    await waitFor(() => expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(2));
    expect(queryByTestId("error-message")).toBeNull();
    expect(setClientFormsStatusLocal).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });

  test("does not crash when the email is changed while a send is still in progress and then fails", async () => {
    const statusSpy = vi.fn();
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        inactive: false,
        formsCompleted: 0,
        forms: { [FORM_TYPE]: { submitted: false, activeToken: false } } as never,
      },
    });
    let failSend!: () => void;
    vi.mocked(formsApi.sendFormToken).mockReturnValue(
      new Promise((resolve) => {
        failSend = () => resolve({ ok: false, data: { error: "Email delivery failed" } } as never);
      })
    );
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: statusSpy,
      successMessage: "",
      setSuccessMessage: vi.fn(),
      error: "",
      setError: vi.fn(),
    }));

    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    fireEvent.click(await waitFor(() => getByTestId(`send-${FORM_TYPE}-button`)));

    fireEvent.change(getByTestId("email-input"), { target: { value: "someone-else@example.com" } });
    expect(statusSpy).toHaveBeenLastCalledWith(null);

    await act(async () => {
      failSend();
    });

    expect(getByTestId("error-message")).toHaveTextContent("Email delivery failed");
    expect(getByTestId("email-input")).toHaveValue("someone-else@example.com");
  });
});
