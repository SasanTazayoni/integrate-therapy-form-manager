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
import { render, fireEvent, waitFor, act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";
import * as ClientContextModule from "../context/ClientContext";
import * as formsApi from "../api/formsFrontend";
import * as clientsApi from "../api/clientsFrontend";
import truncateEmail from "../utils/truncateEmail";
import { FORM_TYPES } from "../../backend/data/formTypes";
import { clientFormsStatus, formsWith } from "../testUtils/clientFormsStatus";
import { STATUS_REFRESH_FAILED_MESSAGE } from "../constants/messages";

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
  vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: true, data: clientFormsStatus() });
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
    }));
  });

  test("button does nothing if clientFormsStatus is missing", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: false, error: "Client not found", status: 404 });
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "test@example.com",
      clientFormsStatus: null,
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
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
      clientFormsStatus: clientFormsStatus({ forms: formsWith({ [FORM_TYPE]: {} }) }),
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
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

    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 1,
      forms: formsWith({
        [FORM_TYPE]: { submitted: false, activeToken: false },
      }),
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendFormToken).mockResolvedValue({ ok: true, data: { message: "Form sent via email" } });

    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMock,
      setClientFormsStatus: setClientFormsStatusMock,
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

  test("shows the error on that form's card, not at the top, and resets activeToken if sendFormToken fails", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const FORM_TYPE_LOCAL = FORM_TYPES[2];

    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 1,
      forms: formsWith({
        [FORM_TYPE_LOCAL]: { submitted: false, activeToken: false },
      }),
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    const errorMessage = "Network error";
    vi.mocked(formsApi.sendFormToken).mockResolvedValue({
      ok: false,
      error: errorMessage,
    });

    const setClientFormsStatusSpy = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: setClientFormsStatusSpy,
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

      expect(getByTestId(`form-error-${FORM_TYPE_LOCAL}`)).toHaveTextContent(errorMessage);
      expect(screen.queryByTestId("error-message")).toBeNull();
      const setClientFormsStatusCalls = setClientFormsStatusSpy.mock.calls;
      const lastCall =
        setClientFormsStatusCalls[setClientFormsStatusCalls.length - 1]!;
      const updatedStatus = lastCall[0] as { forms: Record<string, { activeToken: boolean }> };
      expect(updatedStatus.forms[FORM_TYPE_LOCAL]!.activeToken).toBe(false);
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    fireEvent.click(checkButton);
    await waitFor(() => expect(screen.queryByTestId(`form-error-${FORM_TYPE_LOCAL}`)).toBeNull());
  });

  test("keeps the current status and says so when the refresh after sending a form fails", async () => {
    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 0,
      forms: formsWith({ [FORM_TYPE]: { submitted: false, activeToken: false } }),
    });
    vi.mocked(clientsApi.fetchClientStatus)
      .mockResolvedValueOnce({ ok: true, data: mockClientStatus })
      .mockResolvedValueOnce({ ok: false, error: "Refresh failed" });
    vi.mocked(formsApi.sendFormToken).mockResolvedValue({ ok: true, data: { message: "Form sent via email" } });

    const setClientFormsStatusLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: setClientFormsStatusLocal,
    }));

    const { getByTestId, findByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    await waitFor(() => expect(getByTestId("success-message")).toBeInTheDocument());

    fireEvent.click(getByTestId(`send-${FORM_TYPE}-button`));

    await waitFor(() => expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(2));
    expect(await findByTestId("warning-message")).toHaveTextContent(STATUS_REFRESH_FAILED_MESSAGE);
    expect(screen.queryByTestId("error-message")).toBeNull();
    expect(setClientFormsStatusLocal).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });

  test("does not crash when the email is changed while a send is still in progress and then fails", async () => {
    const statusSpy = vi.fn();
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: clientFormsStatus({
        inactive: false,
        formsCompleted: 0,
        forms: formsWith({ [FORM_TYPE]: { submitted: false, activeToken: false } }),
      }),
    });
    let failSend!: () => void;
    vi.mocked(formsApi.sendFormToken).mockReturnValue(
      new Promise((resolve) => {
        failSend = () => resolve({ ok: false, error: "Email delivery failed" });
      })
    );
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: vi.fn(),
      setClientFormsStatus: statusSpy,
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
