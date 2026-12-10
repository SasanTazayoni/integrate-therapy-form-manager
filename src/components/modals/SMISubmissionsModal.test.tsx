import { render, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import SMISubmissionsModal from "./SMISubmissionsModal";
import { useClientContext } from "../../context/ClientContext";
import { fetchAllSmiForms } from "../../api/formsFrontend";
import { formatDate } from "../../utils/formatDate";
import type { SmiSubmission } from "../../../backend/data/apiTypes";

vi.mock("../../context/ClientContext");
vi.mock("../../api/formsFrontend");

beforeEach(() => {
  let modalRoot = document.getElementById("modal-root");
  if (!modalRoot) {
    modalRoot = document.createElement("div");
    modalRoot.setAttribute("id", "modal-root");
    document.body.appendChild(modalRoot);
  }
  modalRoot.innerHTML = "";
});

const submission = (id: string, submittedAt: string) => ({
  id,
  submittedAt,
  scores: { smi_vc_score: { score: 1.5, label: "Average" } } as SmiSubmission["scores"],
});

const historyWith = (...smiForms: ReturnType<typeof submission>[]) =>
  vi.mocked(fetchAllSmiForms).mockResolvedValue({ ok: true, data: { clientName: "Alice", smiForms } });

describe("SMISubmissionsModal", () => {
  const onSelect = vi.fn();
  const onClose = vi.fn();

  const renderModal = (isOpen = true) =>
    render(<SMISubmissionsModal isOpen={isOpen} onClose={onClose} onSelect={onSelect} />);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useClientContext).mockReturnValue({
      email: "test@example.com",
      setEmail: vi.fn(),
      clientFormsStatus: null,
      setClientFormsStatus: vi.fn(),
    });
  });

  test("does not render when isOpen is false", () => {
    const { queryByText } = renderModal(false);

    expect(queryByText(/Previous SMI Submissions/i)).toBeNull();
  });

  test("renders modal with loader initially and shows empty message", async () => {
    historyWith();

    const { getByTestId, queryByTestId } = renderModal();

    expect(getByTestId("smi-loading")).toBeInTheDocument();
    expect(getByTestId("smi-loading")).toHaveAttribute("role", "status");
    expect(getByTestId("smi-loading")).toHaveTextContent("Loading previous SMI submissions…");
    await waitFor(() => {
      expect(queryByTestId("smi-loading")).toBeNull();
      expect(getByTestId("smi-error")).toHaveTextContent("No SMI submissions found.");
    });
  });

  test("lists each SMI submission by its date", async () => {
    historyWith(submission("1", "2025-09-06T00:00:00Z"));

    const { findByTestId } = renderModal();

    expect(await findByTestId("smi-form-item-1")).toHaveTextContent("6 Sept 2025");
  });

  test("passes the chosen submission on unchanged", async () => {
    const chosen = submission("1", "2025-09-06T00:00:00Z");
    historyWith(chosen);

    const { findByTestId } = renderModal();
    const formItem = await findByTestId("smi-form-item-1");
    fireEvent.click(formItem);

    expect(onSelect).toHaveBeenCalledWith(chosen);
    expect(formItem).toHaveTextContent(formatDate(chosen.submittedAt));
  });

  test("passes on a date that still formats correctly in a Japanese-language browser", async () => {
    const toLocale = Date.prototype.toLocaleDateString;
    const japaneseDates = vi
      .spyOn(Date.prototype, "toLocaleDateString")
      .mockImplementation(function (this: Date, _locales, options) {
        return toLocale.call(this, "ja-JP", options);
      });
    historyWith(submission("1", "2025-09-06T00:00:00Z"));

    try {
      const { findByTestId } = renderModal();
      const formItem = await findByTestId("smi-form-item-1");
      expect(formItem).toHaveTextContent("2025年9月6日");

      fireEvent.click(formItem);
      const passedOn = onSelect.mock.calls[0]![0] as SmiSubmission;
      expect(formatDate(passedOn.submittedAt)).toBe("2025年9月6日");
    } finally {
      japaneseDates.mockRestore();
    }
  });

  test("clicking close button calls onClose", () => {
    historyWith();
    const { getByText } = renderModal();

    fireEvent.click(getByText(/Close/i));

    expect(onClose).toHaveBeenCalled();
  });

  test("shows an error if no client email is available", async () => {
    vi.mocked(useClientContext).mockReturnValue({
      email: "",
      setEmail: vi.fn(),
      clientFormsStatus: null,
      setClientFormsStatus: vi.fn(),
    });

    const { getByTestId, queryByTestId } = renderModal();

    expect(queryByTestId("smi-loading")).toBeNull();
    await waitFor(() => {
      expect(getByTestId("smi-error")).toHaveTextContent("No client email available.");
    });
    expect(fetchAllSmiForms).not.toHaveBeenCalled();
  });

  test("shows an error and no list when the submissions cannot be fetched", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({ ok: false, error: "some backend failure" });

    const { getByTestId, queryByTestId } = renderModal();

    expect(getByTestId("smi-loading")).toBeInTheDocument();
    await waitFor(() => {
      expect(queryByTestId("smi-loading")).toBeNull();
      expect(getByTestId("smi-error")).toHaveTextContent("Failed to fetch SMI submissions.");
      expect(queryByTestId("smi-form-list")).toBeNull();
    });
  });
});
