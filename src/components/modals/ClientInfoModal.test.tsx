import { render, fireEvent } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import ClientInfoModal from "./ClientInfoModal";
import { MAX_NAME_LENGTH } from "../../../backend/data/clientLimits";

beforeEach(() => {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) {
    const container = document.createElement("div");
    container.setAttribute("id", "modal-root");
    document.body.appendChild(container);
  }
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("ClientInfoModal", () => {
  const defaultProps = {
    name: "John Doe",
    dob: "2000-01-01",
    error: "",
    closing: false,
    onNameChange: vi.fn(),
    onDobChange: vi.fn(),
    onSubmit: vi.fn(),
  };

  test("renders modal with title, inputs, and buttons", () => {
    const { getByText, getByLabelText, getByRole } = render(
      <ClientInfoModal {...defaultProps} />
    );

    expect(getByText("Your information")).toBeInTheDocument();

    const nameInput = getByLabelText("Full Name") as HTMLInputElement;
    const dobInput = getByLabelText("Date of Birth") as HTMLInputElement;

    expect(nameInput.value).toBe("John Doe");
    expect(dobInput.value).toBe("2000-01-01");

    getByText("Submit");
    getByText("Clear");

    expect(getByRole("dialog")).toBeInTheDocument();
  });

  test("shows a date of birth already on record, in the YYYY-MM-DD form the backend sends", () => {
    const { getByLabelText } = render(<ClientInfoModal {...defaultProps} name="" dob="1990-05-17" />);

    expect(getByLabelText("Date of Birth")).toHaveValue("1990-05-17");
  });

  test("a full timestamp would leave the date box blank, which is why the backend sends only the date", () => {
    const { getByLabelText } = render(<ClientInfoModal {...defaultProps} name="" dob="1990-05-17T00:00:00.000Z" />);

    expect(getByLabelText("Date of Birth")).toHaveValue("");
  });

  test("calls onNameChange and onDobChange when inputs change", () => {
    const { getByLabelText } = render(<ClientInfoModal {...defaultProps} />);

    const nameInput = getByLabelText("Full Name");
    const dobInput = getByLabelText("Date of Birth");

    fireEvent.change(nameInput, { target: { value: "Jane Smith" } });
    expect(defaultProps.onNameChange).toHaveBeenCalledWith("Jane Smith");

    fireEvent.change(dobInput, { target: { value: "1999-12-31" } });
    expect(defaultProps.onDobChange).toHaveBeenCalledWith("1999-12-31");
  });

  test("calls onSubmit when Submit button is clicked", () => {
    const { getByText } = render(<ClientInfoModal {...defaultProps} />);
    fireEvent.click(getByText("Submit"));
    expect(defaultProps.onSubmit).toHaveBeenCalledTimes(1);
  });

  test("displays the error message and marks both fields invalid", () => {
    const { getByText, getByLabelText } = render(<ClientInfoModal {...defaultProps} error="Name is required" />);

    expect(getByText("Name is required")).toBeVisible();
    expect(getByLabelText("Full Name")).toHaveAttribute("aria-invalid", "true");
    expect(getByLabelText("Date of Birth")).toHaveAccessibleDescription("Name is required");
  });

  test("only offers birth dates from 1900 up to today, the range the server accepts", () => {
    vi.useFakeTimers({ now: new Date("2026-03-04T12:00:00Z"), toFake: ["Date"] });
    const { getByLabelText } = render(<ClientInfoModal {...defaultProps} />);
    vi.useRealTimers();

    expect(getByLabelText("Date of Birth")).toHaveAttribute("min", "1900-01-01");
    expect(getByLabelText("Date of Birth")).toHaveAttribute("max", "2026-03-04");
  });

  test("Clear empties both inputs", () => {
    const { getByText, getByLabelText } = render(
      <ClientInfoModal {...defaultProps} />
    );

    const nameInput = getByLabelText("Full Name");
    const dobInput = getByLabelText("Date of Birth");

    fireEvent.change(nameInput, { target: { value: "Changed Name" } });
    fireEvent.change(dobInput, { target: { value: "1990-01-01" } });

    fireEvent.click(getByText("Clear"));

    expect(defaultProps.onNameChange).toHaveBeenCalledWith("");
    expect(defaultProps.onDobChange).toHaveBeenCalledWith("");
  });

  test("lets the browser fill in the name and birthday, and stops the name at the backend's limit", () => {
    const { getByLabelText } = render(<ClientInfoModal {...defaultProps} />);

    expect(getByLabelText("Full Name")).toHaveAttribute("autocomplete", "name");
    expect(getByLabelText("Full Name")).toHaveAttribute("maxlength", String(MAX_NAME_LENGTH));
    expect(getByLabelText("Date of Birth")).toHaveAttribute("autocomplete", "bday");
  });

  test("links both inputs to the error message, and marks them invalid only while there is an error", () => {
    const { getByLabelText, rerender } = render(<ClientInfoModal {...defaultProps} />);
    expect(getByLabelText("Full Name")).toHaveAttribute("aria-describedby", "client-info-error");
    expect(getByLabelText("Full Name")).not.toHaveAttribute("aria-invalid");

    rerender(<ClientInfoModal {...defaultProps} error="Please enter your full name" />);

    expect(getByLabelText("Full Name")).toHaveAccessibleDescription("Please enter your full name");
    expect(getByLabelText("Date of Birth")).toHaveAttribute("aria-invalid", "true");
  });
});
