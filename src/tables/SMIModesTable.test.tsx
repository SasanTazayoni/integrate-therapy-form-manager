import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, test, expect, beforeEach, vi, type Mock } from "vitest";
import SMIModesTable from "./SMIModesTable";
import * as SMIHelpers from "../utils/SMIHelpers";
import { ClientProvider } from "../context/ClientProvider";
import type { RenderOptions } from "@testing-library/react";
import type { SmiSubmission } from "../../backend/data/apiTypes";

function renderWithClient(component: React.ReactNode, options: RenderOptions = {}) {
  return render(<ClientProvider>{component}</ClientProvider>, options);
}

describe("SMIModesTable", () => {
  const mockOpenModal = vi.fn();
  const smiScores: Record<string, string | null> = {
    smi_dp_score: "3-high",
    smi_ba_score: "1-low",
    smi_sa_score: "5-severe",
  };
  const smi = { submittedAt: "2025-08-24", scores: {} } as SmiSubmission;
  let mockOnSelectSubmission: Mock;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnSelectSubmission = vi.fn();

    vi.spyOn(SMIHelpers, "getCellData").mockImplementation((cell) => {
      const value = smiScores[cell];
      if (!value) return null;
      const [score = "", rating = ""] = value.split("-");
      return {
        display: score,
        highlightLevel: (
          rating === "high"
            ? "highlight"
            : rating === "severe"
            ? "severe"
            : "none"
        ) as "highlight" | "severe" | "none",
      };
    });

    let modalRoot = document.getElementById("modal-root");
    if (!modalRoot) {
      modalRoot = document.createElement("div");
      modalRoot.setAttribute("id", "modal-root");
      document.body.appendChild(modalRoot);
    }
    modalRoot.innerHTML = "";
  });

  test("renders all SMI modes", () => {
    const { getAllByText } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    expect(getAllByText("Detached Protector").length).toBeGreaterThan(0);
    expect(getAllByText("Bully and Attack").length).toBeGreaterThan(0);
    expect(getAllByText("Healthy Adult *").length).toBeGreaterThan(0);
  });

  test("applies yellow highlight for high-rated cells", () => {
    const { getAllByText } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const cell = getAllByText("Detached Protector")[0]!.closest("td");
    expect(cell).toHaveClass("bg-yellow-200");
    expect(cell).not.toHaveClass("border-yellow-400");
  });

  test("applies red highlight for severe-rated cells", () => {
    const { getAllByText } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const cell = getAllByText("Self-Aggrandizer")[0]!.closest("td");
    expect(cell).toHaveClass("bg-red-300");
    expect(cell).not.toHaveClass("border-red-500");
  });

  test("clicking summary sheet icon calls openModal", () => {
    const { container } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const fileTextButtons = container.querySelectorAll("svg");
    if (fileTextButtons.length > 0) fireEvent.click(fileTextButtons[0]!);

    expect(mockOpenModal).toHaveBeenCalled();
  });

  test("clicking desktop Database icon opens SMI modal", async () => {
    const { getAllByText, getByTestId } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const desktopIcon = getByTestId("db-icon-desktop");

    await act(async () => {
      fireEvent.click(desktopIcon);
    });

    await waitFor(() => {
      const modals = getAllByText("Previous SMI Submissions");
      expect(modals[0]).toBeInTheDocument();
    });
  });

  test("clicking mobile Database icon opens SMI modal", async () => {
    const { getAllByText, getByTestId } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const mobileIcon = getByTestId("db-icon-mobile");

    await act(async () => {
      fireEvent.click(mobileIcon);
    });

    await waitFor(() => {
      const modals = getAllByText("Previous SMI Submissions");
      expect(modals[0]).toBeInTheDocument();
    });
  });

  test("renders fallback '-' for missing data", () => {
    vi.spyOn(SMIHelpers, "getCellData").mockImplementation((cell) => {
      if (cell === "smi_vc_score") return null;
      if (cell === "smi_ha_score") return {} as ReturnType<typeof SMIHelpers.getCellData>;
      return { display: smiScores[cell] ?? "", highlightLevel: "none" };
    });

    const { getAllByText } = renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const vulnerableChildCell =
      getAllByText("Vulnerable Child")[0]!.parentElement;
    expect(vulnerableChildCell).toHaveTextContent("—");

    const healthyAdultCell = getAllByText("Healthy Adult *")[0]!.parentElement;
    expect(healthyAdultCell).toHaveTextContent("—");
  });

  test("closing SMI modal calls handleCloseSmiModal", async () => {
    renderWithClient(
      <SMIModesTable
        openModal={mockOpenModal}
        smi={smi}
        onSelectSubmission={mockOnSelectSubmission}
      />
    );

    const desktopIcon = document.querySelector(
      '[data-testid="db-icon-desktop"]'
    );
    await act(async () => {
      fireEvent.click(desktopIcon!);
    });

    const modal = document.querySelector(".modal");
    expect(modal).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => {
      expect(modal!.parentElement).not.toBeInTheDocument();
    });
  });

  test("the icon buttons' tooltips are valid inside a button and not read out twice", () => {
    const { getAllByRole } = renderWithClient(
      <SMIModesTable openModal={mockOpenModal} smi={null} onSelectSubmission={mockOnSelectSubmission} />
    );

    const iconButtons = getAllByRole("button", { name: /SMI score summary sheet|Previous SMI Submissions/ });
    expect(iconButtons).toHaveLength(4);
    for (const button of iconButtons) {
      expect(button.querySelector("div")).toBeNull();
      expect(button.querySelector("span")).toHaveAttribute("aria-hidden", "true");
    }
  });
});
