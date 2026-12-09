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
import { render, fireEvent, waitFor } from "@testing-library/react";
import Dashboard from "./Dashboard";
import { useClientContext } from "../context/ClientContext";
import { MemoryRouter } from "react-router-dom";
import * as clientsApi from "../api/clientsFrontend";
import { clientFormsStatus } from "../testUtils/clientFormsStatus";

vi.mock("../context/ClientContext", () => ({
  useClientContext: vi.fn(),
}));

vi.mock("../api/clientsFrontend", () => ({
  fetchClientStatus: vi.fn(),
  addClient: vi.fn(),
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

describe("Dashboard - handleConfirmAddClient", () => {
  const setEmailMock = vi.fn();
  const setClientFormsStatusMock = vi.fn();

  beforeEach(() => {
    vi.mocked(useClientContext).mockImplementation(statefulClientContext({
      email: "",
      setEmail: setEmailMock,
      clientFormsStatus: null,
      setClientFormsStatus: setClientFormsStatusMock,
    }));
    vi.clearAllMocks();
  });

  test("successfully adds a client and triggers handleCheckProgress", async () => {
    const mockEmail = "test@example.com";

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: false,
      error: "Client not found",
      status: 404,
    });

    vi.mocked(clientsApi.addClient).mockResolvedValueOnce({
      ok: true,
      data: { message: "Client added" },
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: clientFormsStatus({ inactive: false, formsCompleted: 0 }),
    });

    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: mockEmail } });

    const checkButton = getByTestId("check-button");
    fireEvent.click(checkButton);

    const addClientButton = await waitFor(() =>
      getByTestId("add-client-button")
    );
    fireEvent.click(addClientButton);

    await waitFor(() => {
      expect(clientsApi.addClient).toHaveBeenCalledWith(mockEmail);
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(mockEmail);
    });
  });

  test("shows error when adding a client fails", async () => {
    const mockEmail = "test@example.com";

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: false,
      error: "Client not found",
      status: 404,
    });

    vi.mocked(clientsApi.addClient).mockResolvedValueOnce({
      ok: false,
      error: "Failed to add client",
    });

    const { getByTestId, getByText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const emailInput = getByTestId("email-input");
    fireEvent.change(emailInput, { target: { value: mockEmail } });

    const checkButton = getByTestId("check-button");
    fireEvent.click(checkButton);

    const addClientButton = await waitFor(() =>
      getByTestId("add-client-button")
    );
    fireEvent.click(addClientButton);

    await waitFor(() => {
      expect(clientsApi.addClient).toHaveBeenCalledWith(mockEmail);
      expect(getByText("Failed to add client")).toBeInTheDocument();
      expect(clientsApi.fetchClientStatus).toHaveBeenCalledWith(mockEmail);
    });
  });

  test("displays success message after successfully adding a client", async () => {
    const mockEmail = "test@example.com";

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: false,
      error: "Client not found",
      status: 404,
    });

    vi.mocked(clientsApi.addClient).mockResolvedValueOnce({
      ok: true,
      data: { message: "Client added" },
    });

    vi.mocked(clientsApi.fetchClientStatus).mockResolvedValueOnce({
      ok: true,
      data: clientFormsStatus({ inactive: false, formsCompleted: 0 }),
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

    const addClientButton = await waitFor(() =>
      getByTestId("add-client-button")
    );
    fireEvent.click(addClientButton);

    await findByText(`Retrieved data successfully for ${mockEmail}`);
  });
});
