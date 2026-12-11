import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import EmailInput from "./EmailInput";

describe("EmailInput", () => {
  const setEmailMock = vi.fn();
  const setErrorMock = vi.fn();
  const setShowAddClientPromptMock = vi.fn();
  const onConfirmAddClientMock = vi.fn();

  const defaultProps = {
    email: "",
    setEmail: setEmailMock,
    error: "",
    setError: setErrorMock,
    showAddClientPrompt: false,
    setShowAddClientPrompt: setShowAddClientPromptMock,
    loading: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("links the input to the message area, which screen readers announce", () => {
    const { getByTestId, getByText } = render(
      <EmailInput {...defaultProps} successMessage="Retrieved data successfully" />
    );

    const input = getByTestId("email-input");
    expect(input).toHaveAttribute("id", "client-email");
    expect(input).toHaveAccessibleDescription("Retrieved data successfully");
    expect(getByText("Retrieved data successfully").parentElement).toHaveAttribute("aria-live", "polite");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  test("marks the input invalid while there is an error", () => {
    const { getByTestId } = render(<EmailInput {...defaultProps} error="Client not found" />);

    expect(getByTestId("email-input")).toHaveAttribute("aria-invalid", "true");
    expect(getByTestId("email-input")).toHaveAccessibleDescription("Client not found");
  });

  test("uses a custom id when given one", () => {
    const { getByTestId } = render(<EmailInput {...defaultProps} id="other-email" />);

    expect(getByTestId("email-input")).toHaveAttribute("id", "other-email");
    expect(getByTestId("email-input")).toHaveAttribute("aria-describedby", "other-email-status");
  });

  test("renders the input with the correct value", () => {
    const { getByTestId } = render(<EmailInput {...defaultProps} />);
    const input = getByTestId("email-input") as HTMLInputElement;
    expect(input.value).toBe("");
  });

  test("calls setEmail, setError, and setShowAddClientPrompt on input change", () => {
    const { getByTestId } = render(<EmailInput {...defaultProps} />);
    const input = getByTestId("email-input");
    fireEvent.change(input, { target: { value: "test@example.com" } });
    expect(setEmailMock).toHaveBeenCalledWith("test@example.com");
    expect(setErrorMock).toHaveBeenCalledWith("");
    expect(setShowAddClientPromptMock).toHaveBeenCalledWith(false);
  });

  test("renders loading indicator when loading is true and no error or success", () => {
    const { getByText } = render(
      <EmailInput {...defaultProps} loading={true} />
    );
    expect(getByText("Loading...")).toBeInTheDocument();
  });

  test("renders error message when error prop is set", () => {
    const { getByTestId } = render(
      <EmailInput {...defaultProps} error="Invalid email" />
    );
    const errorMsg = getByTestId("error-message");
    expect(errorMsg).toBeInTheDocument();
    expect(errorMsg).toHaveTextContent("Invalid email");
  });

  test("renders success message when successMessage is set and no error", () => {
    const { getByTestId } = render(
      <EmailInput {...defaultProps} successMessage="Added successfully" />
    );
    const successMsg = getByTestId("success-message");
    expect(successMsg).toBeInTheDocument();
    expect(successMsg).toHaveTextContent("Added successfully");
  });

  test("shows a warning without marking the input invalid, ahead of a success message but behind an error", () => {
    const { getByTestId, queryByTestId, queryByText, rerender } = render(
      <EmailInput {...defaultProps} loading={true} warning="Status not loaded" successMessage="Sent" />
    );

    expect(getByTestId("warning-message")).toHaveTextContent("Status not loaded");
    expect(getByTestId("email-input")).toHaveAccessibleDescription("Status not loaded");
    expect(getByTestId("email-input")).not.toHaveAttribute("aria-invalid");
    expect(queryByTestId("success-message")).toBeNull();
    expect(queryByText("Loading...")).toBeNull();

    rerender(<EmailInput {...defaultProps} warning="Status not loaded" error="Client not found" />);
    expect(getByTestId("error-message")).toHaveTextContent("Client not found");
    expect(queryByTestId("warning-message")).toBeNull();
  });

  test("renders add client button when showAddClientPrompt and onConfirmAddClient are set and not loading", () => {
    const { getByTestId } = render(
      <EmailInput
        {...defaultProps}
        showAddClientPrompt={true}
        onConfirmAddClient={onConfirmAddClientMock}
      />
    );
    const button = getByTestId("add-client-button");
    expect(button).toBeInTheDocument();
    fireEvent.click(button);
    expect(onConfirmAddClientMock).toHaveBeenCalled();
  });

  test("does not render add client button if loading is true", () => {
    const { queryByTestId } = render(
      <EmailInput
        {...defaultProps}
        loading={true}
        showAddClientPrompt={true}
        onConfirmAddClient={onConfirmAddClientMock}
      />
    );
    expect(queryByTestId("add-client-button")).toBeNull();
  });

  test("applies 'missing' class when error exists and email is empty", () => {
    const { getByTestId } = render(
      <EmailInput {...defaultProps} email="" error="Invalid" />
    );
    const input = getByTestId("email-input");
    expect(input.className).toContain("missing");
  });

  test("does not apply 'missing' class when email is not empty", () => {
    const { getByTestId } = render(
      <EmailInput {...defaultProps} email="test@example.com" error="Invalid" />
    );
    const input = getByTestId("email-input");
    expect(input.className).not.toContain("missing");
  });
});
