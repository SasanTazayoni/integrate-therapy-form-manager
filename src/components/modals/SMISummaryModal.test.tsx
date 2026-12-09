import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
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

describe("SMISummaryModal", () => {
  const mockSmi: SmiSubmission = {
    submittedAt: "2025-08-21T00:00:00Z",
    scores: Object.fromEntries(
      SMI_SCORE_KEYS.map((key) => [key, { score: 3, label: "Moderate" }])
    ) as SmiSubmission["scores"],
  };
  const mockClientName = "John Doe";
  const mockClientDob = "1990-01-01";

  const summaryDialog = () => screen.queryByRole("dialog", { name: /SMI Score Summary Sheet/ });

  test("renders a wide modal titled with the submission date, showing client info", () => {
    render(
      <SMISummaryModal
        isOpen={true}
        onClose={vi.fn()}
        smi={mockSmi}
        clientName={mockClientName}
        clientDob={mockClientDob}
      />
    );

    const dialog = summaryDialog()!;
    expect(dialog).toHaveClass("modal", "wide-modal");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName(/21 Aug 2025/);
    expect(dialog).toHaveTextContent(mockClientName);
    expect(dialog).toHaveTextContent("1990");
    expect(screen.getByTestId("cards")).toBeInTheDocument();
  });

  test("does not render modal when isOpen is false", () => {
    render(<SMISummaryModal isOpen={false} onClose={() => {}} smi={null} />);
    expect(summaryDialog()).toBeNull();
  });

  test("clicking the overlay fades the modal out, then calls onClose", async () => {
    const onClose = vi.fn();
    render(<SMISummaryModal isOpen={true} onClose={onClose} smi={null} />);
    const overlay = summaryDialog()!.parentElement!;

    fireEvent.click(overlay);

    expect(overlay).toHaveClass("fade-out");
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  test("the Close button fades the modal out, then calls onClose", async () => {
    const onClose = vi.fn();
    render(<SMISummaryModal isOpen={true} onClose={onClose} smi={null} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(summaryDialog()!.parentElement).toHaveClass("fade-out");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
