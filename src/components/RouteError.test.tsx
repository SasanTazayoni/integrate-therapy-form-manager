import { render, screen } from "@testing-library/react";
import RouteError from "./RouteError";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useRouteError: vi.fn(),
    isRouteErrorResponse: (error: unknown) =>
      typeof (error as { status?: unknown })?.status === "number" &&
      typeof (error as { statusText?: unknown })?.statusText === "string",
  };
});

const { useRouteError } = await import("react-router-dom");

const DEFAULT_MESSAGE = "An unexpected error occurred. Please try again.";

const expectErrorDialog = (title: string, message: string) => {
  const dialog = screen.getByRole("alertdialog", { name: title });
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(dialog).toHaveAccessibleDescription(message);
};

describe("RouteError", () => {
  beforeEach(() => {
    const modalRoot = document.createElement("div");
    modalRoot.id = "modal-root";
    document.body.appendChild(modalRoot);
  });

  afterEach(() => {
    document.getElementById("modal-root")?.remove();
    vi.clearAllMocks();
  });

  test("falls back to default when not a RouteErrorResponse", () => {
    vi.mocked(useRouteError).mockReturnValue(new Error("Boom"));
    render(<RouteError />);
    expectErrorDialog("Something went wrong", DEFAULT_MESSAGE);
    expect(document.title).toBe("Something went wrong | Integrate Therapy");
  });

  test("uses data string", () => {
    vi.mocked(useRouteError).mockReturnValue({ status: 400, statusText: "Bad Request", data: "Custom string" });
    render(<RouteError />);
    expectErrorDialog("400 Bad Request", "Custom string");
  });

  test("uses data.message from object", () => {
    vi.mocked(useRouteError).mockReturnValue({
      status: 404,
      statusText: "Not Found",
      data: { message: "Not found msg" },
    });
    render(<RouteError />);
    expectErrorDialog("404 Not Found", "Not found msg");
  });

  test.each([
    ["an empty object", {}],
    ["null", null],
    ["an empty message", { message: "" }],
    ["an empty string", ""],
  ])("falls back to the default message when data is %s", (_label, data) => {
    vi.mocked(useRouteError).mockReturnValue({ status: 500, statusText: "Server Error", data });
    render(<RouteError />);
    expectErrorDialog("500 Server Error", DEFAULT_MESSAGE);
  });
});
