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
  default: ({ onDeactivateClient }: { onDeactivateClient: () => void }) => (
    <button data-testid="modal-button-deactivate" onClick={onDeactivateClient}>
      Deactivate
    </button>
  ),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...(actual as object), useNavigate: () => vi.fn() };
});

describe("Dashboard - deactivate client flow", () => {
  const mockClientFormsStatus = clientFormsStatus({ inactive: false });

  const contextValue = {
    email: "",
    setEmail: vi.fn(),
    clientFormsStatus: mockClientFormsStatus,
    setClientFormsStatus: vi.fn(),
  };

  test("deactivates client successfully", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    const deactivateClientMock = vi
      .spyOn(clientsApi, "deactivateClient")
      .mockResolvedValue({
        ok: true,
        data: { message: "Deactivated successfully" },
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

    fireEvent.click(getByTestId("modal-button-deactivate"));

    await waitFor(() =>
      expect(deactivateClientMock).toHaveBeenCalledWith("test@example.com")
    );

    await findByText("Client test@example.com deactivated successfully");
  });

  test("shows error if deactivateClient API fails", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    vi.spyOn(clientsApi, "deactivateClient").mockResolvedValue({
      ok: false,
      error: "Failed to deactivate client",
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

    fireEvent.click(getByTestId("modal-button-deactivate"));
    await findByText("Failed to deactivate client");
  });

  test("shows an error and calls nothing before a client has been looked up", async () => {
    const deactivateClientMock = vi
      .spyOn(clientsApi, "deactivateClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("modal-button-deactivate"));
    expect(deactivateClientMock).not.toHaveBeenCalled();
    expect(await findByText(NO_CONFIRMED_EMAIL_MESSAGE)).toBeInTheDocument();
  });

  test("prevents a second deactivation while loading is true", async () => {
    const deactivateClientMock = vi
      .spyOn(clientsApi, "deactivateClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const mockEmail = "test@example.com";
    const mockClientStatus = clientFormsStatus({
      inactive: true,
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

    fireEvent.click(getByTestId("modal-button-deactivate"));
    fireEvent.click(getByTestId("modal-button-deactivate"));

    await waitFor(() => {
      expect(deactivateClientMock).toHaveBeenCalledTimes(1);
    });
  });

  test("keeps the current status and says so when the refresh after deactivate fails", async () => {
    const fetchSpy = vi.spyOn(clientsApi, "fetchClientStatus");
    fetchSpy.mockClear();
    fetchSpy
      .mockResolvedValueOnce({ ok: true, data: mockClientFormsStatus })
      .mockResolvedValueOnce({ ok: false, error: "Refresh failed" });
    vi.spyOn(clientsApi, "deactivateClient").mockResolvedValue({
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

    fireEvent.click(getByTestId("modal-button-deactivate"));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(await findByTestId("warning-message")).toHaveTextContent(STATUS_REFRESH_FAILED_MESSAGE);
    expect(screen.queryByTestId("error-message")).toBeNull();
    expect(contextValue.setClientFormsStatus).not.toHaveBeenCalledWith(
      expect.objectContaining({ error: "Refresh failed" })
    );
  });
});
