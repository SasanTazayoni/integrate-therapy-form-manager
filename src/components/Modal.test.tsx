import type React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import Modal, { APP_ROOT_ID } from "./Modal";

beforeEach(() => {
  const modalRoot = document.createElement("div");
  modalRoot.setAttribute("id", "modal-root");
  document.body.appendChild(modalRoot);
});

afterEach(() => {
  const modalRoot = document.getElementById("modal-root");
  modalRoot?.remove();
  vi.useRealTimers();
});

describe("Modal", () => {
  test("renders inside the portal", () => {
    render(
      <Modal ariaLabelledBy="modal-title">
        <div>Content</div>
      </Modal>
    );

    const portalRoot = document.getElementById("modal-root")!;
    const modal = portalRoot.querySelector(".modal");

    expect(modal).toBeInTheDocument();
    expect(modal).toHaveTextContent("Content");
  });

  test("uses only the modal class when no className is given", () => {
    render(
      <Modal ariaLabelledBy="modal-title">
        <div>Content</div>
      </Modal>
    );

    expect(document.querySelector("[aria-modal]")).toHaveAttribute("class", "modal");
  });

  test("adds a given className after the modal class", () => {
    render(
      <Modal ariaLabelledBy="modal-title" className="wide">
        <div>Content</div>
      </Modal>
    );

    expect(document.querySelector("[aria-modal]")).toHaveAttribute("class", "modal wide");
  });

  test("calls onOverlayClick when clicking on overlay", () => {
    const onOverlayClick = vi.fn();

    render(
      <Modal ariaLabelledBy="modal-title" onOverlayClick={onOverlayClick}>
        <div>Content</div>
      </Modal>
    );

    const portalRoot = document.getElementById("modal-root")!;
    const overlay = portalRoot.querySelector(".overlay")!;

    fireEvent.click(overlay);
    expect(onOverlayClick).toHaveBeenCalled();
  });

  test("does not call onOverlayClick when clicking inside modal content", () => {
    const onOverlayClick = vi.fn();

    render(
      <Modal ariaLabelledBy="modal-title" onOverlayClick={onOverlayClick}>
        <div data-testid="modal-content">Content</div>
      </Modal>
    );

    const portalRoot = document.getElementById("modal-root")!;
    const content = portalRoot.querySelector("[data-testid='modal-content']")!;

    fireEvent.click(content);
    expect(onOverlayClick).not.toHaveBeenCalled();
  });

  test("calls onCloseFinished after closing timeout", () => {
    vi.useFakeTimers();
    const onCloseFinished = vi.fn();

    render(
      <Modal
        ariaLabelledBy="modal-title"
        closing
        onCloseFinished={onCloseFinished}
      >
        <div>Content</div>
      </Modal>
    );

    vi.advanceTimersByTime(500);
    expect(onCloseFinished).toHaveBeenCalled();
  });

  test("starts hidden, fades in on the next frame, and fades out when closing", async () => {
    const { rerender } = render(
      <Modal ariaLabelledBy="modal-title">
        <div>Content</div>
      </Modal>
    );

    const portalRoot = document.getElementById("modal-root")!;
    const overlay = portalRoot.querySelector(".overlay")!;

    expect(overlay).toHaveClass("overlay fade-out");
    await waitFor(() => expect(overlay).toHaveClass("overlay fade-in"));

    rerender(
      <Modal ariaLabelledBy="modal-title" closing>
        <div>Content</div>
      </Modal>
    );

    expect(overlay).toHaveClass("overlay fade-out");
  });

  test("sets correct ARIA attributes", () => {
    render(
      <Modal
        ariaLabelledBy="modal-title"
        ariaDescribedBy="modal-desc"
        role="alertdialog"
      >
        <div>Content</div>
      </Modal>
    );

    const portalRoot = document.getElementById("modal-root")!;
    const modal = portalRoot.querySelector(".modal")!;

    expect(modal).toHaveAttribute("role", "alertdialog");
    expect(modal).toHaveAttribute("aria-labelledby", "modal-title");
    expect(modal).toHaveAttribute("aria-describedby", "modal-desc");
  });
});

describe("Modal keyboard: Escape", () => {
  const renderWithOutsideButton = (props: Partial<React.ComponentProps<typeof Modal>> = {}) => {
    const outside = document.createElement("button");
    outside.textContent = "Outside";
    document.body.appendChild(outside);
    outside.focus();

    const utils = render(
      <Modal ariaLabelledBy="modal-title" {...props}>
        <button>Inside</button>
      </Modal>
    );
    const modal = document.querySelector(".modal") as HTMLElement;
    return { ...utils, outside, modal };
  };

  afterEach(() => {
    document.querySelectorAll("body > button").forEach((button) => button.remove());
  });

  const focusIsInside = (modal: HTMLElement) =>
    waitFor(() => expect(modal.contains(document.activeElement)).toBe(true));

  test("closes a dismissible modal, the same as clicking the overlay", async () => {
    const onOverlayClick = vi.fn();
    const { modal } = renderWithOutsideButton({ onOverlayClick });
    await focusIsInside(modal);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    expect(onOverlayClick).toHaveBeenCalledTimes(1);
  });

  test("keeps focus trapped inside the modal after Escape", async () => {
    const { modal, outside } = renderWithOutsideButton({ onOverlayClick: vi.fn() });
    await focusIsInside(modal);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    outside.focus();

    expect(modal.contains(document.activeElement)).toBe(true);
  });

  test("does nothing on a modal that cannot be dismissed, and keeps focus trapped", async () => {
    const { modal, outside } = renderWithOutsideButton();
    await focusIsInside(modal);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    outside.focus();

    expect(modal).toBeInTheDocument();
    expect(modal.contains(document.activeElement)).toBe(true);
  });

  test("ignores Escape while the modal is already closing, and keeps focus trapped", async () => {
    const onOverlayClick = vi.fn();
    const { modal, outside } = renderWithOutsideButton({ onOverlayClick, closing: true });
    await focusIsInside(modal);

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    outside.focus();

    expect(onOverlayClick).not.toHaveBeenCalled();
    expect(modal.contains(document.activeElement)).toBe(true);
  });

  test("ignores other keys", async () => {
    const onOverlayClick = vi.fn();
    const { modal } = renderWithOutsideButton({ onOverlayClick });
    await focusIsInside(modal);

    fireEvent.keyDown(document.activeElement!, { key: "Enter" });

    expect(onOverlayClick).not.toHaveBeenCalled();
  });
});

describe("Modal: page behind it", () => {
  let appRoot: HTMLElement;

  beforeEach(() => {
    appRoot = document.createElement("div");
    appRoot.id = APP_ROOT_ID;
    document.body.appendChild(appRoot);
  });

  afterEach(() => {
    appRoot.remove();
  });

  const renderModal = () =>
    render(
      <Modal ariaLabelledBy="modal-title">
        <button>Inside</button>
      </Modal>
    );

  test("makes the rest of the app inert while open, and restores it on close", () => {
    expect(appRoot).not.toHaveAttribute("inert");

    const { unmount } = renderModal();
    expect(appRoot).toHaveAttribute("inert");

    unmount();
    expect(appRoot).not.toHaveAttribute("inert");
  });

  test("keeps the app inert until the last open modal closes", () => {
    const first = renderModal();
    const second = renderModal();

    first.unmount();
    expect(appRoot).toHaveAttribute("inert");

    second.unmount();
    expect(appRoot).not.toHaveAttribute("inert");
  });

  test("does not make the modal itself inert", () => {
    renderModal();

    expect(document.getElementById("modal-root")).not.toHaveAttribute("inert");
    expect(appRoot.contains(document.querySelector(".modal"))).toBe(false);
  });
});

describe("Modal without #modal-root", () => {
  beforeEach(() => {
    document.getElementById("modal-root")?.remove();
  });

  test("throws if #modal-root is missing from the DOM", () => {
    expect(() =>
      render(
        <Modal ariaLabelledBy="modal-title">
          <div>Content</div>
        </Modal>
      )
    ).toThrow("Modal requires a #modal-root element in the DOM");
  });
});
