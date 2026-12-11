import { statefulClientContext } from "../testUtils/statefulClientContext";
import { storeTestToken } from "../testUtils/createTestToken";
import { clearToken } from "../api/authSession";
import api, { LOGOUT_PATH } from "../api/api";
import {
  describe,
  test,
  expect,
  vi,
  beforeEach,
  beforeAll,
  afterAll,
} from "vitest";
import { render, fireEvent } from "@testing-library/react";
import Dashboard from "./Dashboard";
import { useClientContext } from "../context/ClientContext";
import { MemoryRouter, useNavigate } from "react-router-dom";

vi.mock("../context/ClientContext", () => ({
  useClientContext: vi.fn(),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...(actual as object),
    useNavigate: vi.fn(),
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

describe("Dashboard - render checks", () => {
  beforeEach(() => {
    vi.mocked(useClientContext).mockImplementation(statefulClientContext({
      email: "",
      setEmail: vi.fn(),
      clientFormsStatus: null,
      setClientFormsStatus: vi.fn(),
    }));
  });

  test("renders the dashboard title", () => {
    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    expect(getByTestId("dashboard-title")).toBeInTheDocument();
    expect(document.title).toBe("Dashboard | Integrate Therapy");
  });

  test("renders the email input field", () => {
    const { getByTestId, getByLabelText } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    expect(getByTestId("email-input")).toBeInTheDocument();
    expect(getByLabelText("Please enter client email to check the progress")).toBe(getByTestId("email-input"));
  });

  test("the key button locks the dashboard behind the login modal and ends the session on the server", () => {
    const logoutRequest = vi.spyOn(api, "post").mockResolvedValue({ data: null });
    const { getByRole, queryByRole } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
    expect(queryByRole("dialog")).not.toBeInTheDocument();

    try {
      fireEvent.click(getByRole("button", { name: "Lock dashboard" }));

      expect(getByRole("dialog")).toBeInTheDocument();
      expect(logoutRequest).toHaveBeenCalledWith(LOGOUT_PATH, null, expect.anything());
    } finally {
      logoutRequest.mockRestore();
      storeTestToken();
    }
  });

  test("Summary button triggers navigate call", () => {
    const navigateMock = vi.fn();
    vi.mocked(useNavigate).mockReturnValue(navigateMock);

    const { getByTestId } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    fireEvent.click(getByTestId("summary-button"));
    expect(navigateMock).toHaveBeenCalledWith("/summary");
  });
});
