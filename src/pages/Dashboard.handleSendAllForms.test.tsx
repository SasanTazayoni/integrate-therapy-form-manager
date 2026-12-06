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
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";
import userEvent from "@testing-library/user-event";
import * as ClientContextModule from "../context/ClientContext";
import * as formsApi from "../api/formsFrontend";
import * as clientsApi from "../api/clientsFrontend";
import truncateEmail from "../utils/truncateEmail";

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
  const setErrorMock = vi.fn();
  const setSuccessMessageMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      setEmail: setEmailMock,
      clientFormsStatus: null,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: setSuccessMessageMock,
      error: "",
      setError: setErrorMock,
    }));
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({ ok: true, data: {} as never });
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
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "test@example.com",
      setEmail: setEmailMock,
      clientFormsStatus: null,
      setClientFormsStatus: setClientFormsStatusMock,
      successMessage: "",
      setSuccessMessage: setSuccessMessageMock,
      error: "",
      setError: setErrorMock,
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

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 1,
      forms: {
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({ ok: true, data: {} as never });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 1,
      forms: {
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({
      ok: false,
      data: { error: "Failed to send multiple forms" },
    });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

  test("displays unexpected error if sendMultipleFormTokens throws", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 0,
      forms: {
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockImplementation(() => {
      throw new Error("Network failure");
    });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

    const sendAllButton = getByTestId("send-all-forms-button");
    fireEvent.click(sendAllButton);

    await waitFor(() => {
      const errorMessage = getByTestId("error-message");
      expect(errorMessage).toHaveTextContent(
        "Unexpected error occurred while sending all forms"
      );
    });

    await waitFor(() => {
      expect(sendAllButton).not.toBeDisabled();
    });
  });

  test("displays fallback error if sendMultipleFormTokens returns ok: false without message", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 0,
      forms: {
        YSQ: { activeToken: false, submitted: false },
        SMI: { activeToken: false, submitted: false },
        BECKS: { activeToken: false, submitted: false },
        BURNS: { activeToken: false, submitted: false },
      } as never,
    };

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({ ok: false, data: { error: "" } });

    const setEmailMockLocal = vi.fn();
    const setClientFormsStatusMockLocal = vi.fn();
    vi.mocked(ClientContextModule.useClientContext).mockImplementation(statefulClientContext({
      email: "",
      clientFormsStatus: null,
      setEmail: setEmailMockLocal,
      setClientFormsStatus: setClientFormsStatusMockLocal,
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

  test("keeps the current status when the refresh after sending all forms fails", async () => {
    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 0,
      forms: { YSQ: { activeToken: false, submitted: false }, SMI: { activeToken: false, submitted: false }, BECKS: { activeToken: false, submitted: false }, BURNS: { activeToken: false, submitted: false } } as never,
    };
    vi.mocked(clientsApi.fetchClientStatus)
      .mockResolvedValueOnce({ ok: true, data: mockClientStatus })
      .mockResolvedValueOnce({ ok: false, data: { error: "Refresh failed" } } as never);
    vi.mocked(formsApi.sendMultipleFormTokens).mockResolvedValue({ ok: true, data: {} as never });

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

    const { getByTestId, queryByTestId, findByText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    await waitFor(() => expect(getByTestId("success-message")).toBeInTheDocument());

    fireEvent.click(getByTestId("send-all-forms-button"));

    await waitFor(() => expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(2));
    await findByText("All eligible forms have been sent successfully");
    expect(queryByTestId("error-message")).toBeNull();
    expect(setClientFormsStatusLocal).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });
});
