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
import {
  render,
  fireEvent,
  waitFor,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";
import userEvent from "@testing-library/user-event";
import * as ClientContextModule from "../context/ClientContext";
import * as formsApi from "../api/formsFrontend";
import * as clientsApi from "../api/clientsFrontend";
import truncateEmail from "../utils/truncateEmail";
import { clientFormsStatus, formsWith } from "../testUtils/clientFormsStatus";
import { STATUS_REFRESH_FAILED_MESSAGE } from "../constants/messages";

vi.mock("../context/ClientContext", () => ({
  useClientContext: vi.fn(),
}));

vi.mock("../api/formsFrontend", () => ({
  sendMultipleFormTokens: vi.fn(),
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
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
});

afterAll(() => {
  clearToken();
  const modalRoot = document.getElementById("modal-root");
  if (modalRoot) document.body.removeChild(modalRoot);
});

describe("Dashboard - handleSendAllForms", () => {
  const setEmailMock = vi.fn();
  const setClientFormsStatusMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      setEmail: setEmailMock,
      clientFormsStatus: null,
      setClientFormsStatus: setClientFormsStatusMock,
    }));
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: true, data: clientFormsStatus() });
  });

  test("button does nothing if confirmedEmail is missing", async () => {
    const { findByText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const sendAllButton = await findByText("Send all");
    await userEvent.click(sendAllButton);

    expect(formsApi.sendMultipleFormTokens).not.toHaveBeenCalled();
  });

  test("send all button does nothing if clientFormsStatus is missing", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: false, error: "Client not found", status: 404 });
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "test@example.com",
      setEmail: setEmailMock,
      clientFormsStatus: null,
      setClientFormsStatus: setClientFormsStatusMock,
    }));

    const { findByText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const sendAllButton = await findByText("Send all");
    await userEvent.click(sendAllButton);

    expect(formsApi.sendMultipleFormTokens).not.toHaveBeenCalled();
  });

  test("calls sendMultipleFormTokens with normalized email and prevents double-send", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 1,
      forms: formsWith({
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      }),
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({ ok: true, data: { message: "Form sent via email" } });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

    const sendAllButton = getByTestId("send-all-forms-button");
    fireEvent.click(sendAllButton);
    fireEvent.click(sendAllButton);

    await waitFor(() => {
      expect(formsApi.sendMultipleFormTokens).toHaveBeenCalledTimes(1);
      expect(formsApi.sendMultipleFormTokens).toHaveBeenCalledWith(
        normalizedEmail
      );
    });
  });

  test("displays error if sendMultipleFormTokens fails", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 1,
      forms: formsWith({
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      }),
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({
      ok: false,
      error: "Failed to send multiple forms",
    });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

    const sendAllButton = getByTestId("send-all-forms-button");
    fireEvent.click(sendAllButton);

    await waitFor(() => {
      const errorMessage = getByTestId("error-message");
      expect(errorMessage).toHaveTextContent("Failed to send multiple forms");
    });

    await waitFor(() => {
      expect(sendAllButton).not.toBeDisabled();
    });
  });

  test("keeps the current status and says so when the refresh after sending all forms fails", async () => {
    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 0,
      forms: formsWith({ YSQ: { activeToken: false, submitted: false }, SMI: { activeToken: false, submitted: false }, BECKS: { activeToken: false, submitted: false }, BURNS: { activeToken: false, submitted: false } }),
    });
    vi.mocked(clientsApi.fetchClientStatus)
      .mockResolvedValueOnce({ ok: true, data: mockClientStatus })
      .mockResolvedValueOnce({ ok: false, error: "Refresh failed" });
    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({ ok: true, data: { message: "Form sent via email" } });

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

    fireEvent.click(getByTestId("send-all-forms-button"));

    await waitFor(() => expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(2));
    expect(await findByTestId("warning-message")).toHaveTextContent(STATUS_REFRESH_FAILED_MESSAGE);
    expect(screen.queryByTestId("error-message")).toBeNull();
    expect(setClientFormsStatusLocal).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });
});
