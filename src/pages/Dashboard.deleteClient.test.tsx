import TestClientProvider from "../testUtils/TestClientProvider";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import Dashboard from "./Dashboard";
import { MemoryRouter } from "react-router-dom";
import * as clientsApi from "../api/clientsFrontend";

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
  default: ({ onDeleteClient }: { onDeleteClient: () => void }) => (
    <button data-testid="modal-button-remove" onClick={onDeleteClient}>
      Delete
    </button>
  ),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...(actual as object), useNavigate: () => vi.fn() };
});

describe("Dashboard - delete client flow", () => {
  const mockClientFormsStatus = { exists: true, clientStatus: "active" as const, inactive: false, forms: {} as never };

  const contextValue = {
    email: "",
    setEmail: vi.fn(),
    clientFormsStatus: mockClientFormsStatus,
    setClientFormsStatus: vi.fn(),
    successMessage: "",
    setSuccessMessage: vi.fn(),
    error: "",
    setError: vi.fn(),
  };

  test("Delete button calls deleteClient after typing email and checking progress", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    const deleteClientMock = vi
      .spyOn(clientsApi, "deleteClient")
      .mockResolvedValue({
        ok: true,
        data: { message: "Deleted successfully" },
      });

    const { getByTestId } = render(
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
        expect.objectContaining({ exists: true })
      )
    );

    fireEvent.click(getByTestId("modal-button-remove"));

    await waitFor(() =>
      expect(deleteClientMock).toHaveBeenCalledWith("test@example.com")
    );
  });

  test("after a successful deletion, clears the dashboard and shows a confirmation", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });
    vi.spyOn(clientsApi, "deleteClient").mockResolvedValue({
      ok: true,
      data: { message: "Deleted successfully" },
    });

    const { getByTestId, findByTestId, queryByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), { target: { value: "test@example.com" } });
    fireEvent.click(getByTestId("check-button"));
    await findByTestId("modal-button-remove");
    await waitFor(() =>
      expect(getByTestId("success-message")).toHaveTextContent("Retrieved data successfully")
    );

    fireEvent.click(getByTestId("modal-button-remove"));

    await waitFor(() =>
      expect(getByTestId("success-message")).toHaveTextContent(
        "Client test@example.com deleted successfully"
      )
    );
    expect(getByTestId("email-input")).toHaveValue("");
    expect(queryByTestId("error-message")).toBeNull();
  });

  test("shows error if deleteClient API fails", async () => {
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: mockClientFormsStatus,
    });

    vi.spyOn(clientsApi, "deleteClient").mockResolvedValue({
      ok: false,
      data: { error: "Failed to delete client" },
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
      expect(getByTestId("modal-button-remove")).not.toBeDisabled()
    );

    fireEvent.click(getByTestId("modal-button-remove"));
    await findByText("Failed to delete client");
  });

  test("shows fallback error if deleteClient API fails without error message", async () => {
    const mockEmail = "test@example.com";

    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: { exists: true, clientStatus: "active" as const, inactive: false, formsCompleted: 2, forms: {} as never },
    });

    vi.spyOn(clientsApi, "deleteClient").mockResolvedValue({
      ok: false,
      data: { error: "" },
    });

    const { getByTestId, findByText } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.change(getByTestId("email-input"), {
      target: { value: mockEmail },
    });
    fireEvent.click(getByTestId("check-button"));

    await waitFor(() =>
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(mockEmail)
    );

    fireEvent.click(getByTestId("modal-button-remove"));
    await findByText("Failed to delete client");
  });

  test("skips delete immediately if loading is true", () => {
    const deleteClientMock = vi
      .spyOn(clientsApi, "deleteClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const { getByTestId } = render(
      <MemoryRouter>
        <TestClientProvider value={contextValue}>
          <Dashboard />
        </TestClientProvider>
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("modal-button-remove"));
    expect(deleteClientMock).not.toHaveBeenCalled();
    expect(contextValue.setSuccessMessage).not.toHaveBeenCalled();
    expect(contextValue.setError).not.toHaveBeenCalled();
  });

  test("prevents a second deletion while loading is true", async () => {
    const deleteClientMock = vi
      .spyOn(clientsApi, "deleteClient")
      .mockResolvedValue({ ok: true, data: { message: "" } });

    const mockEmail = "test@example.com";
    const mockClientStatus = {
      exists: true,
      clientStatus: "active" as const,
      inactive: false,
      formsCompleted: 2,
      forms: {} as never,
    };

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

    fireEvent.click(getByTestId("modal-button-remove"));
    fireEvent.click(getByTestId("modal-button-remove"));

    await waitFor(() => {
      expect(deleteClientMock).toHaveBeenCalledTimes(1);
    });
  });
});
