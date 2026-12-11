import TestClientProvider from "../testUtils/TestClientProvider";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import { render, fireEvent, waitFor, screen } from "@testing-library/react";
import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import Dashboard from "./Dashboard";
import { MemoryRouter } from "react-router-dom";
import * as clientsApi from "../api/clientsFrontend";
import { clientFormsStatus } from "../testUtils/clientFormsStatus";
import { NO_CONFIRMED_EMAIL_MESSAGE } from "../constants/messages";
import { STATUS_REFRESH_FAILED_MESSAGE } from "../constants/messages";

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

vi.mock("../components/ClientActions", () => ({
  default: ({ onActivateClient }: { onActivateClient: () => void }) => (
    <button data-testid="modal-button-activate" onClick={onActivateClient}>
      Activate
    </button>
  ),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...(actual as object), useNavigate: () => vi.fn() };
});

describe("Dashboard - activate client flow", () => {
  const mockClientFormsStatus = clientFormsStatus({ inactive: true });

  const contextValue = {
    email: "",
    setEmail: vi.fn(),
    clientFormsStatus: mockClientFormsStatus,
    setClientFormsStatus: vi.fn(),
  };

  test("activates client successfully", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    const activateClientMock = vi
      .spyOn(clientsApi, "activateClient")
      .mockResolvedValue({
        ok: true,
        data: { message: "Activated successfully" },
      });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() =>
      expect(contextValue.setClientFormsStatus).toHaveBeenCalledWith(
        expect.objectContaining({ forms: expect.any(Object) })
      )
    );

    fireEvent.click(getByTestId("modal-button-activate"));

    await waitFor(() =>
      expect(activateClientMock).toHaveBeenCalledWith("test@example.com")
    );

    await findByText("Client test@example.com activated successfully");
  });

  test("shows error if activateClient API fails", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    vi.spyOn(clientsApi, "activateClient").mockResolvedValue({
      ok: false,
      error: "Failed to activate client",
    });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() =>
      expect(contextValue.setClientFormsStatus).toHaveBeenCalledWith(
        expect.objectContaining({ forms: expect.any(Object) })
      )
    );

    fireEvent.click(getByTestId("modal-button-activate"));
    await findByText("Failed to activate client");
  });

  test("shows an error and calls nothing before a client has been looked up", async () => {
    const activateClientMock = vi
      .spyOn(clientsApi, "activateClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("modal-button-activate"));
    expect(activateClientMock).not.toHaveBeenCalled();
    expect(await findByText(NO_CONFIRMED_EMAIL_MESSAGE)).toBeInTheDocument();
  });

  test("prevents a second activation while loading is true", async () => {
    const activateClientMock = vi
      .spyOn(clientsApi, "activateClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const mockEmail = "test@example.com";
    const mockClientStatus = clientFormsStatus({
      inactive: false,
      formsCompleted: 2,
    });
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientStatus,
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: mockEmail } });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() => {
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(mockEmail);
    });

    fireEvent.click(getByTestId("modal-button-activate"));
    fireEvent.click(getByTestId("modal-button-activate"));

    await waitFor(() => {
      expect(activateClientMock).toHaveBeenCalledTimes(1);
    });
  });

  test("keeps the current status and says so when the refresh after activate fails", async () => {
    const fetchSpy = vi.spyOn(clientsApi, "fetchClientStatus");
    fetchSpy.mockClear();
    fetchSpy
      .mockResolvedValueOnce({ ok: true, data: mockClientFormsStatus })
      .mockResolvedValueOnce({ ok: false, error: "Refresh failed" });
    vi.spyOn(clientsApi, "activateClient").mockResolvedValue({
      ok: true,
      data: { message: "" },
    });

    const { getByTestId, findByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    fireEvent.click(getByTestId("modal-button-activate"));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(await findByTestId("warning-message")).toHaveTextContent(STATUS_REFRESH_FAILED_MESSAGE);
    expect(screen.queryByTestId("error-message")).toBeNull();
    expect(contextValue.setClientFormsStatus).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });
});
