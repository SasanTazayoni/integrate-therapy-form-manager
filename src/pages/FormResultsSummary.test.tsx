import { render, fireEvent, act } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import FormResultsSummary from "./FormResultsSummary";
import { useClientContext } from "../context/ClientContext";
import { useNavigate } from "react-router-dom";
import type { ClientFormsStatus, SmiSubmission } from "../../backend/data/apiTypes";
import { clientFormsStatus } from "../testUtils/clientFormsStatus";
import { NO_CLIENT_SELECTED_MESSAGE } from "../constants/messages";

vi.mock("../context/ClientContext");

vi.mock("react-router-dom", () => ({
  useNavigate: vi.fn(),
}));

vi.mock("../components/modals/SMISummaryModal", () => ({
  default: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) =>
    isOpen ? (
      <div data-testid="smi-modal">
        <button onClick={onClose}>Close</button>
      </div>
    ) : null,
}));

type SMITableProps = {
  openModal?: () => void;
  smi: SmiSubmission | null;
  onSelectSubmission?: (submission: SmiSubmission) => void;
};

type YSQTableProps = {
  selectedColumn: "raw" | "456" | null;
  onHeaderClick: (column: "raw" | "456") => void;
  onHeaderRightClick: (event: React.MouseEvent, column: "raw" | "456") => void;
};

let smiTableProps: SMITableProps = { smi: null };
vi.mock("../tables/SMIModesTable", () => ({
  default: (props: SMITableProps) => {
    smiTableProps = props;
    return (
      <div data-testid="smi-table" onClick={() => props.openModal?.()}>
        SMIModesTable
      </div>
    );
  },
}));

let ysqTableProps: YSQTableProps = {
  selectedColumn: null,
  onHeaderClick: () => {},
  onHeaderRightClick: () => {},
};
vi.mock("../tables/YSQSchemasTable", () => ({
  default: (props: YSQTableProps) => {
    ysqTableProps = props;
    return (
      <table data-testid="ysq-table">
        <thead>
          <tr>
            <th
              data-testid="raw-header"
              onClick={() => props.onHeaderClick("raw")}
              onContextMenu={(event) => props.onHeaderRightClick(event, "raw")}
            >
              Raw Header
            </th>
          </tr>
        </thead>
        <tbody></tbody>
      </table>
    );
  },
}));

vi.mock("../components/BecksBurnsScoreCard", () => ({
  default: ({ title, value, submittedAt }: { title: string; value: string; submittedAt?: string | null }) => (
    <div data-testid={`${title}-card`} data-submitted-at={submittedAt ?? ""}>
      {value}
    </div>
  ),
}));

vi.mock("../components/ProtectedAccess", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("../components/Button", () => ({
  default: (
    props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      children: React.ReactNode;
    }
  ) => <button {...props}>{props.children}</button>,
}));

const baseClientFormsStatus: ClientFormsStatus = clientFormsStatus({
  clientName: "John Doe",
  clientDob: "1990-01-01",
  scores: {
    bdi: { score: 10, label: "Normal", submittedAt: null },
    bai: { score: 15, label: "Mild", submittedAt: null },
    smi: null,
    ysq: null,
  },
});

const smiSubmission = (submittedAt: string) =>
  ({ submittedAt, scores: { smi_vc_score: { score: 2, label: "Average" } } }) as SmiSubmission;

const baseContext = {
  email: "",
  setEmail: vi.fn(),
  setClientFormsStatus: vi.fn(),
  successMessage: "",
  setSuccessMessage: vi.fn(),
  error: "",
  setError: vi.fn(),
};

describe("FormResultsSummary", () => {
  const mockNavigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: baseClientFormsStatus,
    });
  });

  test("renders client info and title", () => {
    const { getByText } = render(<FormResultsSummary />);
    expect(getByText("SMI/YSQ/BAI/BDI Summary Sheet")).toBeInTheDocument();
    expect(getByText(/Client:/)).toBeInTheDocument();
    expect(getByText("John Doe")).toBeInTheDocument();
    expect(getByText(/Date of Birth:/)).toBeInTheDocument();
  });

  test("navigates to dashboard on button click", () => {
    const { getByRole } = render(<FormResultsSummary />);
    fireEvent.click(getByRole("button", { name: /Go to Dashboard/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  test("prints page on print button click", () => {
    window.print = vi.fn();
    const { getByRole } = render(<FormResultsSummary />);
    const printButton = getByRole("button", { name: /Print page/i });
    expect(document.title).toBe("Summary sheet | Integrate Therapy");
    expect(printButton).toHaveAccessibleDescription("Tip: If multiple pages, try scaling to 60%");
    fireEvent.click(printButton);
    expect(window.print).toHaveBeenCalled();
  });

  test("renders empty string for missing clientDob", () => {
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: { ...baseClientFormsStatus, clientDob: null, clientName: "Jane Doe" },
    });
    const { getByText } = render(<FormResultsSummary />);
    expect(getByText(/Date of Birth:/)).toHaveTextContent("Date of Birth:");
  });

  test("right-click on header does nothing if not grayed out", () => {
    const { getByTestId } = render(<FormResultsSummary />);
    fireEvent.contextMenu(getByTestId("raw-header"));
    expect(ysqTableProps.selectedColumn).toBe(null);
  });

  test("renders empty string when clientName is missing", () => {
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: { ...baseClientFormsStatus, clientName: null },
    });
    const { getByText } = render(<FormResultsSummary />);
    expect(getByText(/^Client:/)).toHaveTextContent("Client:");
  });

  test("passes no SMI submission to the table when there is none", () => {
    render(<FormResultsSummary />);
    expect(smiTableProps.smi).toBeNull();
  });

  test("passes the latest SMI submission to the table", () => {
    const latest = smiSubmission("2025-08-25T12:00:00Z");
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: {
        ...baseClientFormsStatus,
        scores: { ...baseClientFormsStatus.scores, smi: latest },
      },
    });
    render(<FormResultsSummary />);
    expect(smiTableProps.smi).toEqual(latest);
  });

  test("shows a past SMI submission once it is chosen", () => {
    render(<FormResultsSummary />);
    const past = smiSubmission("2024-01-01T00:00:00Z");

    act(() => smiTableProps.onSelectSubmission!(past));

    expect(smiTableProps.smi).toBe(past);
  });

  test("explains that no client is selected, instead of an empty sheet, after a reload", () => {
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: null,
    });
    const { getByRole, queryByTestId } = render(<FormResultsSummary />);

    expect(getByRole("status")).toHaveTextContent(NO_CLIENT_SELECTED_MESSAGE);
    expect(queryByTestId("smi-table")).toBeNull();
    expect(queryByTestId("ysq-table")).toBeNull();
    expect(queryByTestId("BAI-card")).toBeNull();

    fireEvent.click(getByRole("button", { name: "Go to Dashboard" }));
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  test("shows BDI and BAI scores, or blanks for a client who hasn't done them", () => {
    const { getByTestId, rerender } = render(<FormResultsSummary />);
    expect(getByTestId("BDI-card")).toHaveTextContent("10 (Normal)");
    expect(getByTestId("BAI-card")).toHaveTextContent("15 (Mild)");

    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: { ...baseClientFormsStatus, scores: { ...baseClientFormsStatus.scores, bdi: null, bai: null } },
    });
    rerender(<FormResultsSummary />);

    expect(getByTestId("BDI-card")).toHaveTextContent("___");
    expect(getByTestId("BAI-card")).toHaveTextContent("___");
    expect(getByTestId("BAI-card")).toHaveAttribute("data-submitted-at", "");
  });

  test("forgets a chosen past SMI when a different client is loaded", () => {
    const { rerender } = render(<FormResultsSummary />);
    const past = smiSubmission("2024-01-01T00:00:00Z");
    act(() => smiTableProps.onSelectSubmission!(past));
    expect(smiTableProps.smi).toBe(past);

    const otherLatest = smiSubmission("2025-09-01T00:00:00Z");
    vi.mocked(useClientContext).mockReturnValue({
      ...baseContext,
      clientFormsStatus: {
        ...baseClientFormsStatus,
        clientName: "Jane Roe",
        scores: { ...baseClientFormsStatus.scores, smi: otherLatest },
      },
    });
    rerender(<FormResultsSummary />);

    expect(smiTableProps.smi).toBe(otherLatest);
  });

  test("right-click on header undoes grayout if already grayed out", () => {
    const { getByTestId } = render(<FormResultsSummary />);
    const rawHeader = getByTestId("raw-header");

    fireEvent.click(rawHeader);
    expect(ysqTableProps.selectedColumn).toBe("raw");

    fireEvent.contextMenu(rawHeader);
    expect(ysqTableProps.selectedColumn).toBe(null);
  });

  test("opens and closes SMIModal", () => {
    const { getByTestId, getByText } = render(<FormResultsSummary />);
    fireEvent.click(getByTestId("smi-table"));
    expect(getByTestId("smi-modal")).toBeInTheDocument();
    fireEvent.click(getByText("Close"));
    expect(() => getByTestId("smi-modal")).toThrow();
  });

  test("clicking the selected column heading again turns it off", () => {
    render(<FormResultsSummary />);

    act(() => ysqTableProps.onHeaderClick("456"));
    expect(ysqTableProps.selectedColumn).toBe("456");

    act(() => ysqTableProps.onHeaderClick("456"));
    expect(ysqTableProps.selectedColumn).toBeNull();

    act(() => ysqTableProps.onHeaderClick("raw"));
    act(() => ysqTableProps.onHeaderClick("456"));
    expect(ysqTableProps.selectedColumn).toBe("456");
  });
});
