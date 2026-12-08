import { render, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import SMISubmissionsModal from "./SMISubmissionsModal";
import { useClientContext } from "../../context/ClientContext";
import { fetchAllSmiForms } from "../../api/formsFrontend";
import type { FetchAllSmiFormsResult } from "../../api/formsFrontend";
import { formatDate } from "../../utils/formatDate";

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

describe("SMISubmissionsModal", () => {
  const mockSetLocalSmiScores = vi.fn();
  const mockSetLocalSmiSubmittedAt = vi.fn();
  const mockOnClose = vi.fn();
  const mockEmail = "test@example.com";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useClientContext).mockReturnValue({
      email: mockEmail,
      setEmail: vi.fn(),
      clientFormsStatus: null,
      setClientFormsStatus: vi.fn(),
    });
  });

  test("does not render when isOpen is false", () => {
    const { queryByText } = render(
      <SMISubmissionsModal
        isOpen={false}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    expect(queryByText(/Previous SMI Submissions/i)).toBeNull();
  });

  test("renders modal with loader initially and shows empty message", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: { smiForms: [] },
    } as FetchAllSmiFormsResult);

    const { getByTestId, queryByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    expect(getByTestId("smi-loading")).toBeInTheDocument();

    await waitFor(() => {
      expect(queryByTestId("smi-loading")).toBeNull();
      expect(getByTestId("smi-error")).toHaveTextContent(
        "No SMI submissions found."
      );
    });
  });

  test("renders a list of SMI submissions", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: {
        smiForms: [
          {
            id: "1",
            submittedAt: "2025-09-06T00:00:00Z",
            smiScores: { vc: 1.5 },
          },
        ],
      },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
    expect(formItem).toBeInTheDocument();
    expect(formItem).toHaveTextContent("6 Sept 2025");
  });

  test("selects an SMI submission correctly", async () => {
    const smiForm = {
      id: "1",
      submittedAt: "2025-09-06T00:00:00Z",
      smiScores: { vc: 1.5 },
    };

    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: { smiForms: [smiForm] },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
    fireEvent.click(formItem);

    await waitFor(() => {
      expect(mockSetLocalSmiScores).toHaveBeenCalledWith({
        smi_vc_score: "1.5",
      });
      expect(mockSetLocalSmiSubmittedAt).toHaveBeenCalledWith("2025-09-06T00:00:00Z");
    });
    expect(formItem).toHaveTextContent(formatDate("2025-09-06T00:00:00Z"));
  });

  test("passes on a date that still formats correctly in a Japanese-language browser", async () => {
    const toLocale = Date.prototype.toLocaleDateString;
    const japaneseDates = vi
      .spyOn(Date.prototype, "toLocaleDateString")
      .mockImplementation(function (this: Date, _locales, options) {
        return toLocale.call(this, "ja-JP", options);
      });
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: { smiForms: [{ id: "1", submittedAt: "2025-09-06T00:00:00Z", smiScores: { vc: 1.5 } }] },
    } as FetchAllSmiFormsResult);

    try {
      const { getByTestId } = render(
        <SMISubmissionsModal
          isOpen={true}
          onClose={mockOnClose}
          setLocalSmiScores={mockSetLocalSmiScores}
          setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
        />
      );
      const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
      expect(formItem).toHaveTextContent("2025年9月6日");

      fireEvent.click(formItem);
      await waitFor(() => expect(mockSetLocalSmiSubmittedAt).toHaveBeenCalled());

      const calls = mockSetLocalSmiSubmittedAt.mock.calls;
      const passedOn = calls[calls.length - 1]![0];
      expect(formatDate(passedOn)).toBe("2025年9月6日");
    } finally {
      japaneseDates.mockRestore();
    }
  });

  test("clicking close button calls onClose", () => {
    const { getByText } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const closeButton = getByText(/Close/i);
    fireEvent.click(closeButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  test("normalizes undefined and null values to null", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: {
        smiForms: [
          {
            id: "1",
            submittedAt: "2025-09-06T00:00:00Z",
            smiScores: {
              vc: undefined as unknown as null,
              ac: null,
              ec: 5,
            },
          },
        ],
      },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
    fireEvent.click(formItem);

    await waitFor(() => {
      expect(mockSetLocalSmiScores).toHaveBeenCalledWith({
        smi_vc_score: null,
        smi_ac_score: null,
        smi_ec_score: "5",
      });
    });
  });

  test("ignores score keys that are not SMI modes", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: true,
      data: {
        smiForms: [
          {
            id: "1",
            submittedAt: "2025-09-06T00:00:00Z",
            smiScores: { vc: 2.5, unknown_mode: 4 },
          },
        ],
      },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    fireEvent.click(await waitFor(() => getByTestId("smi-form-item-1")));

    await waitFor(() => {
      expect(mockSetLocalSmiScores).toHaveBeenCalledWith({ smi_vc_score: "2.5" });
    });
  });

  test("sets error and clears forms if no client email is available", async () => {
    vi.mocked(useClientContext).mockReturnValue({
      email: "",
      setEmail: vi.fn(),
      clientFormsStatus: null,
      setClientFormsStatus: vi.fn(),
    });

    const { getByTestId, queryByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    expect(queryByTestId("smi-loading")).toBeNull();

    await waitFor(() => {
      expect(getByTestId("smi-error")).toHaveTextContent(
        "No client email available."
      );
    });
  });

  test("shows error and clears forms when fetchAllSmiForms returns ok: false", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValue({
      ok: false,
      data: { error: "some backend failure" },
    } as FetchAllSmiFormsResult);

    const { getByTestId, queryByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    expect(getByTestId("smi-loading")).toBeInTheDocument();

    await waitFor(() => {
      expect(queryByTestId("smi-loading")).toBeNull();

      expect(getByTestId("smi-error")).toHaveTextContent(
        "Failed to fetch SMI submissions."
      );

      expect(queryByTestId("smi-form-list")).toBeNull();
    });
  });

  test("sets error and clears forms when fetchAllSmiForms throws", async () => {
    vi.mocked(fetchAllSmiForms).mockRejectedValueOnce(
      new Error("Network failure")
    );

    const { getByTestId, queryByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    expect(getByTestId("smi-loading")).toBeInTheDocument();

    await waitFor(() => {
      expect(queryByTestId("smi-loading")).toBeNull();
      expect(getByTestId("smi-error")).toHaveTextContent(
        "Failed to fetch SMI submissions."
      );

      expect(queryByTestId("smi-form-list")).toBeNull();
    });
  });

  test("applies disabled class when smiScores is empty", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValueOnce({
      ok: true,
      data: {
        smiForms: [
          { id: "1", submittedAt: "2025-09-06T00:00:00Z", smiScores: {} },
        ],
      },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
    expect(formItem).toHaveClass("cursor-not-allowed", "text-gray-400");
  });

  test("does not call handleSelect when disabled item is clicked", async () => {
    vi.mocked(fetchAllSmiForms).mockResolvedValueOnce({
      ok: true,
      data: {
        smiForms: [
          { id: "1", submittedAt: "2025-09-06T00:00:00Z", smiScores: {} },
        ],
      },
    } as FetchAllSmiFormsResult);

    const { getByTestId } = render(
      <SMISubmissionsModal
        isOpen={true}
        onClose={mockOnClose}
        setLocalSmiScores={mockSetLocalSmiScores}
        setLocalSmiSubmittedAt={mockSetLocalSmiSubmittedAt}
      />
    );

    const formItem = await waitFor(() => getByTestId("smi-form-item-1"));
    formItem.click();
    expect(mockSetLocalSmiScores).not.toHaveBeenCalled();
    expect(mockSetLocalSmiSubmittedAt).not.toHaveBeenCalled();
  });
});
