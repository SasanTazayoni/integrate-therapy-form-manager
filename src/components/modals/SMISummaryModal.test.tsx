import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import SMISummaryModal from "./SMISummaryModal";
import type { SmiSubmission } from "../../../backend/data/apiTypes";
import { SMI_SCORE_KEYS } from "../../../backend/data/smiModes";

beforeEach(() => {
  let modalRoot = document.getElementById("modal-root");
  if (!modalRoot) {
    modalRoot = document.createElement("div");
    modalRoot.setAttribute("id", "modal-root");
    document.body.appendChild(modalRoot);
  }
  modalRoot.innerHTML = "";
});

vi.mock("../../tables/SMIModesTableScores", () => ({
  default: ({ label }: { label: string }) => (
    <div data-testid={`table-${label}`}>{label}</div>
  ),
}));

vi.mock("../../tables/SMIModesScoreSummaryCards", () => ({
  default: ({ modeGroups }: { modeGroups: { label: string }[] }) => (
    <div data-testid="cards">{modeGroups.map((group) => group.label).join(",")}</div>
  ),
}));

vi.mock("../Modal", () => ({
  default: ({
    children,
    onCloseFinished,
    closing,
    onOverlayClick,
  }: {
    children: React.ReactNode;
    onCloseFinished?: () => void;
    closing?: boolean;
    onOverlayClick?: () => void;
  }) => (
    <div className="wide-modal" onClick={onOverlayClick}>
      {children}
      {closing && (
        <button data-testid="finish-close" onClick={onCloseFinished} />
      )}
    </div>
  ),
}));

describe("SMISummaryModal", () => {
  const mockSmi: SmiSubmission = {
    submittedAt: "2025-08-21T00:00:00Z",
    scores: Object.fromEntries(
      SMI_SCORE_KEYS.map((key) => [key, { score: 3, label: "Moderate" }])
    ) as SmiSubmission["scores"],
  };
  const mockClientName = "John Doe";
  const mockClientDob = "1990-01-01";

  test("renders modal when isOpen is true and shows client info", () => {
    const onClose = vi.fn();
    const { container } = render(
      <SMISummaryModal
        isOpen={true}
        onClose={onClose}
        smi={mockSmi}
        clientName={mockClientName}
        clientDob={mockClientDob}
      />
    );

    const modal = container.querySelector(".wide-modal");
    expect(modal).not.toBeNull();
    expect(container.textContent).toContain(mockClientName);
    expect(container.textContent).toContain("1990");
    expect(container.querySelector("[data-testid='cards']")).not.toBeNull();
  });

  test("does not render modal when isOpen is false", () => {
    const { container } = render(
      <SMISummaryModal isOpen={false} onClose={() => {}} smi={null} />
    );
    expect(container.querySelector(".wide-modal")).toBeNull();
  });

  test("clicking overlay sets closing and calls onClose when finished", () => {
    const onClose = vi.fn();
    const { container, getByTestId } = render(
      <SMISummaryModal isOpen={true} onClose={onClose} smi={null} />
    );

    fireEvent.click(container.querySelector(".wide-modal")!);
    fireEvent.click(getByTestId("finish-close"));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("handleCloseButtonClick sets closing and calls onClose after finishing", () => {
    const onClose = vi.fn();
    const { getByTestId } = render(
      <SMISummaryModal isOpen={true} onClose={onClose} smi={null} />
    );

    fireEvent.click(getByTestId("internal-close-button"));
    const finishCloseButton = getByTestId("finish-close");
    expect(finishCloseButton).toBeInTheDocument();
    fireEvent.click(finishCloseButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
