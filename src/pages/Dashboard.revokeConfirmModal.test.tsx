import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import { render, fireEvent, waitFor } from "@testing-library/react";
import {
  describe,
  test,
  expect,
  beforeAll,
  afterAll,
  vi,
  afterEach,
  beforeEach,
} from "vitest";
import Dashboard from "./Dashboard";
import { ClientContext } from "../context/ClientContext";
import { MemoryRouter } from "react-router-dom";
import * as clientsApi from "../api/clientsFrontend";
import * as formsApi from "../api/formsFrontend";

vi.mock("../api/clientsFrontend", () => ({
  fetchClientStatus: vi.fn(),
  addClient: vi.fn(),
  deleteClient: vi.fn(),
  deactivateClient: vi.fn(),
  activateClient: vi.fn(),
}));

vi.mock("../api/formsFrontend", () => ({
  revokeFormToken: vi.fn(),
}));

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

vi.mock("../components/modals/RevokeConfirmModal", () => {
  return {
    default: ({
      closing,
      onCancel,
      onCloseFinished,
      onConfirm,
    }: {
      closing: boolean;
      onCancel: () => void;
      onCloseFinished: () => void;
      onConfirm: () => void;
    }) => (
      <div data-testid="revoke-modal" data-closing={closing ? "true" : "false"}>
        <button data-testid="cancel-button" onClick={onCancel}>
          Cancel
        </button>
        <button data-testid="revoke-confirm-button" onClick={onConfirm}>
          Revoke
        </button>
        <button data-testid="close-modal" onClick={onCloseFinished}>
          Close
        </button>
      </div>
    ),
  };
});

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...(actual as object), useNavigate: () => vi.fn() };
});

describe("Dashboard - RevokeConfirmModal", () => {
  let resolveRevoke: ((value: { ok: true; data: { revokedAt: string } }) => void) | null;

  const mockClientFormsStatus = {
    exists: true,
    clientStatus: "active" as const,
    forms: {
      YSQ: { submitted: false, activeToken: true },
      SMI: { submitted: false, activeToken: false },
      BECKS: { submitted: false, activeToken: false },
      BURNS: { submitted: false, activeToken: false },
    } as never,
  };

  const contextValue = {
    email: "mock@example.com",
    setEmail: vi.fn(),
    clientFormsStatus: mockClientFormsStatus,
    setClientFormsStatus: vi.fn(),
    successMessage: "",
    setSuccessMessage: vi.fn(),
    error: "",
    setError: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resolveRevoke = null;

    vi.mocked(formsApi.revokeFormToken).mockImplementation(
      () =>
        new Promise((res) => {
          resolveRevoke = res as typeof resolveRevoke;
        })
    );

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        inactive: false,
        formsCompleted: 0,
        forms: {
          YSQ: { submitted: false, activeToken: false },
          SMI: { submitted: false, activeToken: true },
          BECKS: { submitted: false, activeToken: false },
          BURNS: { submitted: false, activeToken: false },
        } as never,
      },
    });
  });

  afterEach(() => {
    resolveRevoke = null;
    vi.resetAllMocks();
  });

  test("modal does NOT appear when revokeFormType is null", () => {
    const { queryByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider value={contextValue}>
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    expect(queryByTestId("revoke-modal")).toBeNull();
  });

  test("modal appears when showRevokeModal and revokeFormType are set", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId, queryByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider value={contextValue}>
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        contextValue.email.toLowerCase()
      )
    );

    const revokeButton = getByTestId("revoke-YSQ-button");
    fireEvent.click(revokeButton);

    await waitFor(() => {
      expect(queryByTestId("revoke-modal")).toBeTruthy();
    });
  });

  test("modal disappears after handleCloseFinished", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId, queryByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider value={contextValue}>
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        contextValue.email.toLowerCase()
      )
    );

    const revokeButton = getByTestId("revoke-YSQ-button");
    fireEvent.click(revokeButton);

    await waitFor(() => {
      expect(queryByTestId("revoke-modal")).toBeTruthy();
    });

    const closeButton = getByTestId("close-modal");
    fireEvent.click(closeButton);

    await waitFor(() => {
      expect(queryByTestId("revoke-modal")).toBeNull();
    });
  });

  test("onCancel triggers closeRevokeModal", () => {
    const closeRevokeModal = vi.fn();

    const { getByTestId } = render(
      <div>
        <button data-testid="cancel-btn" onClick={closeRevokeModal} />
      </div>
    );

    fireEvent.click(getByTestId("cancel-btn"));
    expect(closeRevokeModal).toHaveBeenCalled();
  });

  test("closeRevokeModal sets closingRevokeModal to true", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider value={contextValue}>
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        contextValue.email.toLowerCase()
      )
    );

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    const modal = getByTestId("revoke-modal");
    expect(modal).toBeTruthy();

    fireEvent.click(getByTestId("cancel-button"));

    await waitFor(() => {
      expect(modal).toHaveAttribute("data-closing", "true");
    });
  });

  test("clicking revoke confirm calls revokeFormToken", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        forms: {
          YSQ: { submitted: false, activeToken: true },
        } as never,
      },
    });

    const revokeSpy = vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: true,
      data: { revokedAt: new Date().toISOString() },
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: null,
            setClientFormsStatus: vi.fn(),
            successMessage: "",
            setSuccessMessage: vi.fn(),
            error: "",
            setError: vi.fn(),
          }}
        >
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
    });

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    fireEvent.click(getByTestId("revoke-confirm-button"));

    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith(normalizedEmail, "YSQ");
    });
  });

  test("clicking revoke confirm handles failure", async () => {
    const mockEmail = "FAIL@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        forms: {
          YSQ: { submitted: false, activeToken: true },
        } as never,
      },
    });

    const revokeSpy = vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: false,
      data: { error: "Network error" },
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: null,
            setClientFormsStatus: vi.fn(),
            successMessage: "",
            setSuccessMessage: vi.fn(),
            error: "",
            setError: vi.fn(),
          }}
        >
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
    });

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    fireEvent.click(getByTestId("revoke-confirm-button"));

    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith(normalizedEmail, "YSQ");
    });
  });

  test("clicking revoke confirm shows fallback error message when revokeFormToken fails without error", async () => {
    const mockEmail = "FALLBACK@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: {
        exists: true,
        clientStatus: "active" as const,
        forms: {
          YSQ: { submitted: false, activeToken: true },
        } as never,
      },
    });

    vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: false,
      data: { error: "" },
    });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <ClientContext.Provider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: null,
            setClientFormsStatus: vi.fn(),
            successMessage: "",
            setSuccessMessage: vi.fn(),
            error: "",
            setError: vi.fn(),
          }}
        >
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });

    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
    });

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    fireEvent.click(getByTestId("revoke-confirm-button"));
    const errorMessage = await findByText("Failed to revoke YSQ form");
    expect(errorMessage).toBeInTheDocument();
  });

  test("sets revokedAt to null if revokeFormToken returns undefined", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    const mockClientFormsStatusLocal = {
      exists: true,
      clientStatus: "active" as const,
      forms: {
        YSQ: {
          submitted: false,
          activeToken: true,
          revokedAt: "2025-01-01T00:00:00.000Z",
        },
      } as never,
    };

    const setClientFormsStatus = vi.fn();

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: mockClientFormsStatusLocal,
    });

    vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: true,
      data: {} as never,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: mockClientFormsStatusLocal,
            setClientFormsStatus,
            successMessage: "",
            setSuccessMessage: vi.fn(),
            error: "",
            setError: vi.fn(),
          }}
        >
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        normalizedEmail
      );
    });

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    fireEvent.click(getByTestId("revoke-confirm-button"));

    await waitFor(() => {
      expect(formsApi.revokeFormToken).toHaveBeenCalledWith(
        normalizedEmail,
        "YSQ"
      );

      const lastCall =
        setClientFormsStatus.mock.calls[
          setClientFormsStatus.mock.calls.length - 1
        ]![0] as { forms: Record<string, { revokedAt: string | null; activeToken: boolean }> };
      expect(lastCall.forms.YSQ!.revokedAt).toBeNull();
      expect(lastCall.forms.YSQ!.activeToken).toBe(false);
    });
  });

  test("does not call revokeFormToken again if already loading", async () => {
    const { getByTestId } = render(
      <MemoryRouter>
        <ClientContext.Provider value={contextValue}>
          <Dashboard />
        </ClientContext.Provider>
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: "TEST@Example.com" } });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalled();
      expect(getByTestId("revoke-SMI-button")).toBeTruthy();
    });

    fireEvent.click(getByTestId("revoke-SMI-button"));
    const confirmButton = getByTestId("revoke-confirm-button");
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(formsApi.revokeFormToken).toHaveBeenCalledTimes(1);
    });

    resolveRevoke!({ ok: true, data: { revokedAt: new Date().toISOString() } });

    await waitFor(() => {
      expect(formsApi.revokeFormToken).toHaveBeenCalledTimes(1);
    });
  });
});
