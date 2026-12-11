import TestClientProvider from "../testUtils/TestClientProvider";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import { render, fireEvent, waitFor, screen } from "@testing-library/react";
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
import { MemoryRouter } from "react-router-dom";
import * as clientsApi from "../api/clientsFrontend";
import * as formsApi from "../api/formsFrontend";
import { clientFormsStatus, formsWith } from "../testUtils/clientFormsStatus";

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

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...(actual as object), useNavigate: () => vi.fn() };
});

describe("Dashboard - RevokeConfirmModal", () => {
  let resolveRevoke: ((value: Awaited<ReturnType<typeof formsApi.revokeFormToken>>) => void) | null;

  const revokeDialog = () => screen.queryByRole("dialog", { name: "Confirm Revoke" });

  const mockClientFormsStatus = clientFormsStatus({
    forms: formsWith({
      YSQ: { submitted: false, activeToken: true },
      SMI: { submitted: false, activeToken: false },
      BECKS: { submitted: false, activeToken: false },
      BURNS: { submitted: false, activeToken: false },
    }),
  });

  const contextValue = {
    email: "mock@example.com",
    setEmail: vi.fn(),
    clientFormsStatus: mockClientFormsStatus,
    setClientFormsStatus: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resolveRevoke = null;

    vi.mocked(formsApi.revokeFormToken).mockImplementation(
      () =>
        new Promise((result) => {
          resolveRevoke = result as typeof resolveRevoke;
        })
    );

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: clientFormsStatus({
        inactive: false,
        formsCompleted: 0,
        forms: formsWith({
          YSQ: { submitted: false, activeToken: false },
          SMI: { submitted: false, activeToken: true },
          BECKS: { submitted: false, activeToken: false },
          BURNS: { submitted: false, activeToken: false },
        }),
      }),
    });
  });

  afterEach(() => {
    resolveRevoke = null;
    vi.resetAllMocks();
  });

  test("modal does NOT appear when revokeFormType is null", () => {
    render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    expect(revokeDialog()).toBeNull();
  });

  test("modal appears when showRevokeModal and revokeFormType are set", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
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
      expect(revokeDialog()).toBeInTheDocument();
    });
  });

  test("modal disappears once its closing animation has finished", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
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
      expect(revokeDialog()).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(revokeDialog()).toBeNull();
    });
  });

  test("cancelling starts the modal's closing animation", async () => {
    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: mockClientFormsStatus,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(
        contextValue.email.toLowerCase()
      )
    );

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    const overlay = revokeDialog()!.parentElement!;

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(overlay).toHaveClass("fade-out");
    });
  });

  test("clicking revoke confirm calls revokeFormToken", async () => {
    const mockEmail = "TEST@Example.com";
    const normalizedEmail = mockEmail.toLowerCase();

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValue({
      ok: true,
      data: clientFormsStatus({
        forms: formsWith({
          YSQ: { submitted: false, activeToken: true },
        }),
      }),
    });

    const revokeSpy = vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: true,
      data: { message: "Form token(s) revoked successfully", revokedAt: new Date().toISOString() },
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: null,
            setClientFormsStatus: vi.fn(),
          }}
        >
          <Dashboard />
        </TestClientProvider>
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
      data: clientFormsStatus({
        forms: formsWith({
          YSQ: { submitted: false, activeToken: true },
        }),
      }),
    });

    const revokeSpy = vi.mocked(formsApi.revokeFormToken).mockResolvedValue({
      ok: false,
      error: "Network error",
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider
          value={{
            email: mockEmail,
            setEmail: vi.fn(),
            clientFormsStatus: null,
            setClientFormsStatus: vi.fn(),
          }}
        >
          <Dashboard />
        </TestClientProvider>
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
    expect(await screen.findByTestId("form-error-YSQ")).toHaveTextContent("Network error");
    expect(screen.queryByTestId("error-message")).toBeNull();
    await waitFor(() => expect(revokeDialog()).toBeNull());
  });

  test("confirming does nothing but close the dialog when no client email has been confirmed", async () => {
    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={{ ...contextValue, email: "" }}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("revoke-YSQ-button"));
    fireEvent.click(getByTestId("revoke-confirm-button"));

    await waitFor(() => expect(revokeDialog()).toBeNull());
    expect(formsApi.revokeFormToken).not.toHaveBeenCalled();
  });

  test("keeps the dialog open and busy while revoking, sends only once, then closes it", async () => {
    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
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
    expect(revokeDialog()).toBeInTheDocument();
    expect(confirmButton).toHaveTextContent("Loading...");
    expect(confirmButton).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    resolveRevoke!({
      ok: true,
      data: { message: "Form token(s) revoked successfully", revokedAt: new Date().toISOString() },
    });

    await waitFor(() => {
      expect(formsApi.revokeFormToken).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => expect(revokeDialog()).toBeNull());
  });
});
