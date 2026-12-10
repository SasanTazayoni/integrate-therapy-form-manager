import { render, fireEvent } from "@testing-library/react";
import { vi, test, describe, beforeEach, expect } from "vitest";
import AdminLoginModal from "./AdminLoginModal";

beforeEach(() => {
  let modalRoot = document.getElementById("modal-root");
  if (!modalRoot) {
    modalRoot = document.createElement("div");
    modalRoot.setAttribute("id", "modal-root");
    document.body.appendChild(modalRoot);
  }
  modalRoot.innerHTML = "";
});

type AdminLoginModalProps = {
  username?: string;
  password?: string;
  error?: string;
  closing?: boolean;
  errorFading?: boolean;
  onUsernameChange?: (value: string) => void;
  onPasswordChange?: (value: string) => void;
  onSubmit?: () => void;
  onClear?: () => void;
};

describe("AdminLoginModal", () => {
  const setup = (props: AdminLoginModalProps = {}) => {
    const defaults = {
      username: "",
      password: "",
      error: "",
      closing: false,
      errorFading: false,
      onUsernameChange: vi.fn(),
      onPasswordChange: vi.fn(),
      onSubmit: vi.fn(),
      onClear: vi.fn(),
    };
    return render(<AdminLoginModal {...defaults} {...props} />);
  };

  test("renders correctly", () => {
    const { getByRole, getByPlaceholderText } = setup();

    expect(getByRole("dialog")).toBeInTheDocument();
    expect(getByRole("heading", { name: /admin login/i })).toBeInTheDocument();
    expect(getByPlaceholderText("Username")).toBeInTheDocument();
    expect(getByPlaceholderText("Password")).toBeInTheDocument();
    expect(getByRole("button", { name: /login/i })).toBeInTheDocument();
    expect(getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  test("calls onUsernameChange and onPasswordChange", () => {
    const onUsernameChange = vi.fn();
    const onPasswordChange = vi.fn();
    const { getByPlaceholderText } = setup({
      onUsernameChange,
      onPasswordChange,
    });

    fireEvent.change(getByPlaceholderText("Username"), {
      target: { value: "admin" },
    });
    fireEvent.change(getByPlaceholderText("Password"), {
      target: { value: "secret" },
    });

    expect(onUsernameChange).toHaveBeenCalledWith("admin");
    expect(onPasswordChange).toHaveBeenCalledWith("secret");
  });

  test("calls onSubmit when form is submitted", () => {
    const onSubmit = vi.fn();
    const { getByRole } = setup({ onSubmit });

    fireEvent.click(getByRole("button", { name: /login/i }));

    expect(onSubmit).toHaveBeenCalled();
  });

  test("calls onClear when Clear button clicked", () => {
    const onClear = vi.fn();
    const { getByRole } = setup({ onClear });

    fireEvent.click(getByRole("button", { name: /clear/i }));
    expect(onClear).toHaveBeenCalled();
  });

  test("shows error message", () => {
    const { getByText } = setup({ error: "Invalid credentials" });
    expect(getByText("Invalid credentials")).toBeInTheDocument();
  });

  test("lets the browser fill in the username and saved password", () => {
    const { getByLabelText } = setup();

    expect(getByLabelText("Username")).toHaveAttribute("autocomplete", "username");
    expect(getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
  });

  test("links both inputs to the error message, and marks them invalid only while there is an error", () => {
    const withoutError = setup();
    for (const label of ["Username", "Password"]) {
      expect(withoutError.getByLabelText(label)).toHaveAttribute("aria-describedby", "admin-login-error");
      expect(withoutError.getByLabelText(label)).not.toHaveAttribute("aria-invalid");
    }
    withoutError.unmount();

    const withError = setup({ error: "Invalid credentials" });

    expect(withError.getByLabelText("Username")).toHaveAccessibleDescription("Invalid credentials");
    expect(withError.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
  });
});
