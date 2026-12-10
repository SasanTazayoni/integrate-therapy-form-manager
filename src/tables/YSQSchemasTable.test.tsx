import { render, fireEvent } from "@testing-library/react";
import { formatDate } from "../utils/formatDate";
import { describe, test, expect, vi, beforeEach } from "vitest";
import YSQSchemasTable from "./YSQSchemasTable";
import {
  headerTextClass,
  cellTextClass,
  getSchemaRowScores,
} from "../utils/YSQHelpers";
import type { LabelledScore, YsqScores } from "../../backend/data/apiTypes";
import type { YSQSchemaCode } from "../../backend/data/ysqSchemaCodes";

const ysqWith = (
  raw: Partial<Record<YSQSchemaCode, number>>,
  score456: Partial<Record<YSQSchemaCode, LabelledScore>>,
  submittedAt: string | null = null
) => ({ submittedAt, raw, score456 }) as YsqScores;

const mockOnHeaderClick = vi.fn();
const mockOnHeaderRightClick = vi.fn();

describe("YSQSchemasTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("headerTextClass returns correct classes", () => {
    expect(headerTextClass("raw", "raw")).toBe("text-gray-900");
    expect(headerTextClass("raw", "456")).toBe("text-gray-500");
    expect(headerTextClass("raw", null)).toBe("text-gray-500");
  });

  test("cellTextClass returns correct classes", () => {
    expect(cellTextClass("456", "456")).toBe("text-gray-900");
    expect(cellTextClass("456", "raw")).toBe("text-gray-300");
    expect(cellTextClass("456", null)).toBe("text-gray-300");
  });

  test("getSchemaRowScores shows both totals and rates from the 4/5/6 score", () => {
    const ysq = ysqWith({ ed: 19 }, { ed: { score: 5, label: "Low" } });

    for (const selected of ["raw", "456"] as const) {
      expect(getSchemaRowScores("ed", selected, ysq)).toEqual({
        rawScore: 19,
        score456: 5,
        rating: "Low",
        highlightLevel: "none",
      });
    }
  });

  test("getSchemaRowScores shows no rating when no column is selected", () => {
    const result = getSchemaRowScores("ed", null, ysqWith({ ed: 40 }, { ed: { score: 30, label: "High" } }));
    expect(result.rating).toBe("");
    expect(result.highlightLevel).toBe("none");
  });

  test("getSchemaRowScores shows nothing when there is no YSQ submission", () => {
    expect(getSchemaRowScores("ed", "raw", null)).toEqual({
      rawScore: undefined,
      score456: undefined,
      rating: "",
      highlightLevel: "none",
    });
  });

  test("renders table headers", () => {
    const { getByText } = render(
      <YSQSchemasTable
        selectedColumn={null}
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
      />
    );
    ["Schema", "Raw", "4/5/6", "Max", "Rating"].forEach((text) => {
      expect(getByText(text)).toBeInTheDocument();
    });
  });

  test("calls onHeaderClick and onHeaderRightClick only for Raw and 4/5/6 headers", () => {
    const { getByText } = render(
      <YSQSchemasTable
        selectedColumn={null}
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
      />
    );

    const rawHeader = getByText("Raw");
    const highScoresHeader = getByText("4/5/6");
    fireEvent.click(rawHeader);
    fireEvent.contextMenu(rawHeader);
    fireEvent.click(highScoresHeader);
    fireEvent.contextMenu(highScoresHeader);
    expect(mockOnHeaderClick).toHaveBeenCalledTimes(2);
    expect(mockOnHeaderClick).toHaveBeenCalledWith("raw");
    expect(mockOnHeaderClick).toHaveBeenCalledWith("456");
    expect(mockOnHeaderRightClick).toHaveBeenCalledTimes(2);
    expect(mockOnHeaderRightClick.mock.calls[0]![1]).toBe("raw");
    expect(mockOnHeaderRightClick.mock.calls[1]![1]).toBe("456");

    const maxHeader = getByText("Max");
    const ratingHeader = getByText("Rating");
    fireEvent.click(maxHeader);
    fireEvent.contextMenu(maxHeader);
    fireEvent.click(ratingHeader);
    fireEvent.contextMenu(ratingHeader);
    expect(mockOnHeaderClick).toHaveBeenCalledTimes(2);
    expect(mockOnHeaderRightClick).toHaveBeenCalledTimes(2);
  });

  test("renders submitted date if provided", () => {
    const date = new Date("2025-08-24T12:00:00.000Z");
    const formattedDate = `(${formatDate(date.toISOString())})`;

    const { getByText } = render(
      <YSQSchemasTable
        selectedColumn={null}
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
        ysq={ysqWith({}, {}, date.toISOString())}
      />
    );

    expect(getByText(formattedDate)).toBeInTheDocument();
  });

  test("does not render a submitted date when there is no YSQ submission", () => {
    const { queryByText } = render(
      <YSQSchemasTable
        selectedColumn={null}
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
      />
    );
    expect(queryByText(/\(\d{1,2}\/\d{1,2}\/\d{4}\)/)).toBeNull();
  });

  test("applies correct gray classes for headers and cells based on selectedColumn", () => {
    const { getByText } = render(
      <YSQSchemasTable
        selectedColumn="raw"
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
        ysq={ysqWith({ ed: 12 }, { ed: { score: 8, label: "Low" } })}
      />
    );

    expect(getByText("Raw")).toHaveClass("text-gray-900");
    expect(getByText("4/5/6")).toHaveClass("text-gray-500");
    const rawCell = getByText("12");
    const score456Cell = getByText("8");
    expect(rawCell).toHaveClass("text-gray-900");
    expect(score456Cell).toHaveClass("text-gray-300");
  });

  test("colours a rating containing 'Severe' red, and only that row", () => {
    const { getAllByRole } = render(
      <YSQSchemasTable
        selectedColumn="456"
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
        ysq={ysqWith(
          { ed: 40, ab: 50 },
          { ed: { score: 30, label: "Severe" }, ab: { score: 20, label: "High" } }
        )}
      />
    );

    const ratingCells = getAllByRole("cell").filter((cell) =>
      cell.classList.contains("rating-cell")
    );
    const red = ratingCells.filter((cell) => cell.classList.contains("bg-red-300"));

    expect(red).toHaveLength(1);
    expect(red[0]).toHaveTextContent("Severe");
  });

  test("applies correct classes for ratings based on highlightLevel", () => {
    const ysq = ysqWith(
      { ed: 25, ab: 40, ma: 10 },
      {
        ed: { score: 20, label: "Low" },
        ab: { score: 35, label: "Very High" },
        ma: { score: 5, label: "Medium" },
      }
    );

    const { getAllByRole } = render(
      <YSQSchemasTable
        selectedColumn="456"
        onHeaderClick={mockOnHeaderClick}
        onHeaderRightClick={mockOnHeaderRightClick}
        ysq={ysq}
      />
    );

    const ratingCells = getAllByRole("cell").filter((cell) =>
      cell.classList.contains("rating-cell")
    );

    ratingCells.forEach((cell) => {
      const rating = cell.getAttribute("data-rating") || "";
      if (rating.toLowerCase().includes("severe")) {
        expect(cell).toHaveClass("bg-red-300");
        expect(cell).not.toHaveClass("border-red-500");
      } else if (
        ["high", "very high"].some((level) => rating.toLowerCase().includes(level))
      ) {
        expect(cell).toHaveClass("bg-yellow-200");
        expect(cell).not.toHaveClass("border-yellow-400");
      } else {
        expect(cell).not.toHaveClass("bg-yellow-200");
        expect(cell).not.toHaveClass("border-yellow-400");
        expect(cell).not.toHaveClass("bg-red-300");
        expect(cell).not.toHaveClass("border-red-500");
      }
    });
  });

  test("the Raw and 4/5/6 headings are keyboard-reachable toggle buttons that say whether they are on", () => {
    const { getByRole } = render(
      <YSQSchemasTable selectedColumn="456" onHeaderClick={mockOnHeaderClick} onHeaderRightClick={mockOnHeaderRightClick} />
    );

    const raw = getByRole("button", { name: "Raw" });
    const high = getByRole("button", { name: "4/5/6" });
    expect(raw).toHaveAttribute("type", "button");
    expect(raw).toHaveAttribute("aria-pressed", "false");
    expect(high).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(high);
    expect(mockOnHeaderClick).toHaveBeenCalledWith("456");
  });
});
