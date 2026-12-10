import { render, fireEvent, act } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, vi, beforeEach, test, afterEach, expect } from "vitest";
import ProtectedAccess from "./ProtectedAccess";
import { MODAL_CLOSE_DURATION_MS } from "../constants/timings";
import { storeTestToken } from "../testUtils/createTestToken";
import {
  expireSession,
  lockSession,
  SESSION_EXPIRED_MESSAGE,
  TOKEN_KEY,
} from "../api/authSession";

vi.mock("../api/authFrontend", () => ({
  login: vi.fn().mockResolvedValue({ ok: false, error: "Invalid credentials" }),
}));

vi.mock("./modals/AdminLoginModal", () => ({
  default: ({
    username,
    password,
    error,
    onUsernameChange,
    onPasswordChange,
    onSubmit,
    onClear,
  }: {
    username: string;
    password: string;
    error: string;
    onUsernameChange: (value: string) => void;
    onPasswordChange: (value: string) => void;
    onSubmit: () => void;
    onClear: () => void;
  }) => (
    <div role="dialog">
      <input
        aria-label="username"
        value={username}
        onChange={(event) => onUsernameChange(event.target.value)}
      />
      <input
        aria-label="password"
        value={password}
        onChange={(event) => onPasswordChange(event.target.value)}
      />
      <div>{error}</div>
      <button type="submit" onClick={onSubmit}>
        Login
      </button>
      <button type="button" onClick={onClear}>
        Clear
      </button>
    </div>
  ),
}));

beforeEach(() => {
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
});

afterEach(() => {
  const modalRoot = document.getElementById("modal-root");
  modalRoot?.remove();
  sessionStorage.clear();
  vi.useRealTimers();
});

describe("ProtectedAccess", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  test("renders children without the login modal when an unexpired token is stored", () => {
    storeTestToken();
    const { getByTestId, queryByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div data-testid="protected-child">Hello</div>
      </ProtectedAccess>
    );

    expect(getByTestId("protected-child")).toBeInTheDocument();
    expect(queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("shows the login modal when the stored token has already expired", () => {
    storeTestToken(-60);
    const { getByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    expect(getByRole("dialog")).toBeInTheDocument();
  });

  test("shows the login modal with a message when the session expires mid-session", () => {
    storeTestToken();
    const { getByRole, getByText, queryByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );
    expect(queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      expireSession();
    });

    expect(getByRole("dialog")).toBeInTheDocument();
    expect(getByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
  });

  test("locking shows the login modal again, without an error message, and logs out", () => {
    storeTestToken(60);
    const { getByRole, queryByRole, getByLabelText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );
    expect(queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      lockSession();
    });

    expect(getByRole("dialog")).toBeInTheDocument();
    expect(getByLabelText(/password/i)).toHaveValue("");
    expect(queryByRole("dialog")).not.toHaveTextContent(SESSION_EXPIRED_MESSAGE);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(queryByRole("dialog")).not.toHaveTextContent(SESSION_EXPIRED_MESSAGE);
  });

  test("logs out automatically when the token's expiry time is reached", () => {
    storeTestToken(60);
    const { getByText, queryByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    act(() => {
      vi.advanceTimersByTime(59_000);
    });
    expect(queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(getByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  test("stops listening for expiry after unmounting", () => {
    storeTestToken(60);
    const { unmount } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    unmount();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(sessionStorage.getItem(TOKEN_KEY)).not.toBeNull();
  });

  test("shows the login modal over a blurred placeholder instead of the page when not authenticated", () => {
    const { getByRole, getByTestId, queryByTestId, container } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div data-testid="protected-child">Hello</div>
      </ProtectedAccess>
    );

    expect(queryByTestId("protected-child")).not.toBeInTheDocument();
    expect(getByRole("dialog")).toBeInTheDocument();
    expect(getByTestId("locked-background")).toHaveAttribute(
      "src",
      `${import.meta.env.BASE_URL}locked-dashboard-desktop.webp`
    );
    expect(
      [...container.querySelectorAll("source")].map((source) => source.getAttribute("srcset"))
    ).toEqual([
      `${import.meta.env.BASE_URL}locked-dashboard-mobile.webp`,
      `${import.meta.env.BASE_URL}locked-dashboard-tablet.webp`,
    ]);
  });

  test("uses the summary placeholder on the summary page", () => {
    const { getByTestId, container } = render(
      <ProtectedAccess lockedPage="summary">
        <div>Child</div>
      </ProtectedAccess>
    );

    expect(getByTestId("locked-background")).toHaveAttribute(
      "src",
      `${import.meta.env.BASE_URL}locked-summary-desktop.webp`
    );
    expect(
      [...container.querySelectorAll("source")].map((source) => source.getAttribute("srcset"))
    ).toEqual([
      `${import.meta.env.BASE_URL}locked-summary-mobile.webp`,
      `${import.meta.env.BASE_URL}locked-summary-tablet.webp`,
    ]);
  });

  test("removes the page content from the DOM when the session is locked", () => {
    storeTestToken(60);
    const { getByTestId, queryByTestId } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div data-testid="protected-child">Client details</div>
      </ProtectedAccess>
    );
    expect(getByTestId("protected-child")).toBeInTheDocument();
    expect(queryByTestId("locked-background")).not.toBeInTheDocument();

    act(() => {
      lockSession();
    });

    expect(queryByTestId("protected-child")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Client details");
    expect(getByTestId("locked-background")).toBeInTheDocument();
  });

  test("handles username/password input changes", () => {
    const { getByLabelText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const usernameInput = getByLabelText(/username/i);
    const passwordInput = getByLabelText(/password/i);

    fireEvent.change(usernameInput, { target: { value: "newuser" } });
    fireEvent.change(passwordInput, { target: { value: "newpass" } });

    expect(usernameInput).toHaveValue("newuser");
    expect(passwordInput).toHaveValue("newpass");
  });

  test("shows error with invalid credentials", async () => {
    const { getByRole, getByText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const submitButton = getByRole("button", { name: /login/i });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    expect(getByText(/invalid credentials/i)).toBeInTheDocument();
  });

  test("sends the password exactly as typed, trimming only the username", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockClear();

    const { getByLabelText, getByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    fireEvent.change(getByLabelText(/username/i), { target: { value: "  therapist  " } });
    fireEvent.change(getByLabelText(/password/i), { target: { value: " pass word " } });

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });

    expect(login).toHaveBeenCalledWith("therapist", " pass word ");
  });

  test("clears the form when clicking clear", () => {
    const { getByLabelText, getByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const usernameInput = getByLabelText(/username/i);
    const passwordInput = getByLabelText(/password/i);
    const clearButton = getByRole("button", { name: /clear/i });

    fireEvent.change(usernameInput, { target: { value: "foo" } });
    fireEvent.change(passwordInput, { target: { value: "bar" } });

    act(() => {
      fireEvent.click(clearButton);
    });

    expect(usernameInput).toHaveValue("");
    expect(passwordInput).toHaveValue("");
  });

  test("a first-time successful login hides the modal after the closing animation", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockResolvedValueOnce({ ok: true });
    const clearSpy = vi.spyOn(window, "clearTimeout");

    const { getByRole, queryByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });
    expect(clearSpy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(MODAL_CLOSE_DURATION_MS);
    });

    expect(queryByRole("dialog")).not.toBeInTheDocument();
    clearSpy.mockRestore();
  });

  test("successful login hides the modal after the closing animation", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login)
      .mockResolvedValueOnce({ ok: false, error: "Invalid credentials" })
      .mockResolvedValueOnce({ ok: true });

    const { getByLabelText, getByRole, queryByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    await act(async () => {
      fireEvent.change(getByLabelText(/username/i), {
        target: { value: "wrong" },
      });
      fireEvent.change(getByLabelText(/password/i), {
        target: { value: "wrong" },
      });
      fireEvent.click(getByRole("button", { name: /login/i }));
    });

    await act(async () => {
      fireEvent.change(getByLabelText(/username/i), {
        target: { value: "admin" },
      });
      fireEvent.change(getByLabelText(/password/i), {
        target: { value: "password" },
      });
      fireEvent.click(getByRole("button", { name: /login/i }));
    });

    act(() => {
      vi.advanceTimersByTime(MODAL_CLOSE_DURATION_MS);
    });

    expect(queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("shows live countdown message when rate-limited (429)", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockResolvedValueOnce({
      ok: false,
      error: "Too many incorrect attempts",
      retryAfter: 3,
    });

    const { getByRole, getByText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });

    expect(getByText(/please wait 3 seconds/i)).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(getByText(/please wait 2 seconds/i)).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(getByText(/please wait 1 second$/i)).toBeInTheDocument();
  });

  test("shows longer lockouts in minutes and seconds", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockResolvedValueOnce({
      ok: false,
      error: "Too many incorrect attempts",
      retryAfter: 300,
    });

    const { getByRole, getByText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });
    expect(getByText(/please wait 5 minutes$/i)).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(getByText(/please wait 4 minutes 59 seconds$/i)).toBeInTheDocument();
  });

  test("clears fade timers from a prior 401 when a 429 arrives", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login)
      .mockResolvedValueOnce({ ok: false, error: "Invalid credentials" })
      .mockResolvedValueOnce({ ok: false, error: "Too many incorrect attempts", retryAfter: 5 });

    const clearSpy = vi.spyOn(window, "clearTimeout");

    const { getByRole, getByText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const loginBtn = getByRole("button", { name: /login/i });

    await act(async () => { fireEvent.click(loginBtn); });
    // fade timers are now set — don't advance time
    await act(async () => { fireEvent.click(loginBtn); });

    expect(clearSpy).toHaveBeenCalled();
    expect(getByText(/please wait 5 seconds/i)).toBeInTheDocument();
    clearSpy.mockRestore();
  });

  test("clears existing countdown interval when a second 429 arrives", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login)
      .mockResolvedValueOnce({ ok: false, error: "Too many incorrect attempts", retryAfter: 60 })
      .mockResolvedValueOnce({ ok: false, error: "Too many incorrect attempts", retryAfter: 60 });

    const clearIntervalSpy = vi.spyOn(window, "clearInterval");

    const { getByRole } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const loginBtn = getByRole("button", { name: /login/i });

    await act(async () => { fireEvent.click(loginBtn); });
    // countdown is now running
    await act(async () => { fireEvent.click(loginBtn); });

    expect(clearIntervalSpy).toHaveBeenCalled();
    clearIntervalSpy.mockRestore();
  });

  test("clears error and stops countdown when timer reaches zero", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockResolvedValueOnce({
      ok: false,
      error: "Too many incorrect attempts",
      retryAfter: 2,
    });

    const { getByRole, queryByText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });

    act(() => { vi.advanceTimersByTime(2000); });

    expect(queryByText(/please wait/i)).not.toBeInTheDocument();
    expect(queryByText(/too many/i)).not.toBeInTheDocument();
  });

  test("under StrictMode, the end of the countdown stops its timer once and keeps counting correctly", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login).mockResolvedValueOnce({
      ok: false,
      error: "Too many incorrect attempts",
      retryAfter: 2,
    });
    const clearIntervalSpy = vi.spyOn(window, "clearInterval");

    const { getByRole, queryByText } = render(
      <StrictMode>
        <ProtectedAccess lockedPage="dashboard">
          <div>Child</div>
        </ProtectedAccess>
      </StrictMode>
    );

    await act(async () => {
      fireEvent.click(getByRole("button", { name: /login/i }));
    });
    clearIntervalSpy.mockClear();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(queryByText(/too many/i)).toBeInTheDocument();
    expect(clearIntervalSpy).not.toHaveBeenCalled();

    act(() => { vi.advanceTimersByTime(1000); });
    expect(queryByText(/too many/i)).not.toBeInTheDocument();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
    clearIntervalSpy.mockRestore();
  });

  test("second handleSubmit clears existing fadeOut and clearError timers", async () => {
    const { login } = await import("../api/authFrontend");
    vi.mocked(login)
      .mockResolvedValueOnce({ ok: false, error: "Invalid credentials" })
      .mockResolvedValueOnce({ ok: true });

    vi.useFakeTimers();
    const clearSpy = vi.spyOn(window, "clearTimeout");

    const { getByRole, getByLabelText } = render(
      <ProtectedAccess lockedPage="dashboard">
        <div>Child</div>
      </ProtectedAccess>
    );

    const usernameInput = getByLabelText(/username/i);
    const passwordInput = getByLabelText(/password/i);
    const submitButton = getByRole("button", { name: /login/i });

    await act(async () => {
      fireEvent.change(usernameInput, { target: { value: "wronguser" } });
      fireEvent.change(passwordInput, { target: { value: "wrongpass" } });
      fireEvent.click(submitButton);
    });

    await act(async () => {
      fireEvent.change(usernameInput, { target: { value: "admin" } });
      fireEvent.change(passwordInput, { target: { value: "password" } });
      fireEvent.click(submitButton);
    });

    expect(clearSpy).toHaveBeenCalled();

    clearSpy.mockRestore();
    vi.useRealTimers();
  });
});
