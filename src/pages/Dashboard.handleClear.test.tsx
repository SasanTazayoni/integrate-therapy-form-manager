import { describe, test, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import Dashboard from "./Dashboard";
import { ClientProvider } from "../context/ClientProvider";
import * as clientsApi from "../api/clientsFrontend";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import { clientFormsStatus } from "../testUtils/clientFormsStatus";

const EMAIL = "olivia@complete.com";

const SummaryStandIn = () => {
  const navigate = useNavigate();
  return (
    <button data-testid="back-to-dashboard" onClick={() => navigate("/")}>
      Back
    </button>
  );
};

const renderApp = () =>
  render(
    <ClientProvider>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/summary" element={<SummaryStandIn />} />
        </Routes>
      </MemoryRouter>
    </ClientProvider>
  );

beforeAll(() => {
  storeTestToken();
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
});

afterAll(() => {
  clearToken();
  document.getElementById("modal-root")?.remove();
});

describe("Dashboard - Clear and navigating to the Summary", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(clientsApi, "fetchClientStatus").mockResolvedValue({
      ok: true,
      data: clientFormsStatus({ inactive: false, formsCompleted: 0 }),
    });
  });

  const lookUpClient = async (getByTestId: (id: string) => HTMLElement) => {
    fireEvent.change(getByTestId("email-input"), { target: { value: EMAIL } });
    fireEvent.click(getByTestId("check-button"));
    await waitFor(() => expect(getByTestId("success-message")).toHaveTextContent("Retrieved data"));
  };

  test("keeps the client when going to the Summary and back", async () => {
    const { getByTestId, findByTestId } = renderApp();
    await lookUpClient(getByTestId);

    fireEvent.click(getByTestId("summary-button"));
    fireEvent.click(await findByTestId("back-to-dashboard"));

    await waitFor(() => expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(2));
    expect(await findByTestId("email-input")).toHaveValue(EMAIL);
  });

  test("a cleared dashboard stays empty after going to the Summary and back", async () => {
    const { getByTestId, findByTestId } = renderApp();
    await lookUpClient(getByTestId);

    fireEvent.click(getByTestId("clear-button"));
    expect(getByTestId("email-input")).toHaveValue("");

    fireEvent.click(getByTestId("summary-button"));
    fireEvent.click(await findByTestId("back-to-dashboard"));

    expect(await findByTestId("email-input")).toHaveValue("");
    expect(clientsApi.fetchClientStatus).toHaveBeenCalledTimes(1);
  });
});
