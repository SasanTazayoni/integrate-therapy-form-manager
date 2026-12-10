import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi, afterEach } from "vitest";
import LockButton from "./LockButton";
import { SESSION_LOCKED_EVENT, TOKEN_KEY } from "../api/authSession";
import { storeTestToken } from "../testUtils/createTestToken";
import api from "../api/api";

vi.mock("../api/api", () => ({
  LOGIN_PATH: "/auth/login",
  LOGOUT_PATH: "/auth/logout",
  default: { post: vi.fn().mockResolvedValue({ data: null }) },
}));

describe("LockButton", () => {
  afterEach(() => {
    sessionStorage.clear();
  });

  test("is a labelled button with the animated border, in blue", () => {
    const { getByRole } = render(<LockButton />);

    const button = getByRole("button", { name: "Lock dashboard" });
    expect(button).toHaveClass("border-button", "border-button--blue");
    expect(button).toHaveAttribute("title", "Lock dashboard");
  });

  test("clicking it logs out and announces that the dashboard was locked", () => {
    const token = storeTestToken();
    const listener = vi.fn();
    window.addEventListener(SESSION_LOCKED_EVENT, listener);

    const { getByRole } = render(<LockButton />);
    fireEvent.click(getByRole("button", { name: "Lock dashboard" }));

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/auth/logout", null, {
      headers: { Authorization: `Bearer ${token}` },
    });
    window.removeEventListener(SESSION_LOCKED_EVENT, listener);
  });
});
