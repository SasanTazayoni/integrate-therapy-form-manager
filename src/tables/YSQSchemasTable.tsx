import React from "react";
import { formatDate } from "../utils/formatDate";
import {
  headerTextClass,
  cellTextClass,
  getSchemaRowScores,
  type SelectedColumn,
} from "../utils/YSQHelpers";
import type { YsqScores } from "../../backend/data/apiTypes";
import { YSQ_TABLE_SCHEMAS } from "../data/YSQTableSchemas";
import { highlightBackground } from "../utils/highlight";

type YSQSchemasTableProps = {
  selectedColumn: SelectedColumn;
  onHeaderClick: (column: "raw" | "456") => void;
  onHeaderRightClick: (
    event: React.MouseEvent<HTMLElement>,
    column: "raw" | "456"
  ) => void;
  ysq?: YsqScores | null;
};

type ColumnToggleProps = {
  label: string;
  selected: boolean;
  className: string;
  onToggle: () => void;
};

function ColumnToggle({ label, selected, className, onToggle }: ColumnToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={`w-full p-2 font-bold bg-transparent border-0 cursor-pointer select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 ${className}`}
    >
      {label}
    </button>
  );
}

export default function YSQSchemasTable({
  selectedColumn,
  onHeaderClick,
  onHeaderRightClick,
  ysq,
}: YSQSchemasTableProps) {
  const ysqSubmittedAt = ysq?.submittedAt;

  return (
    <section className="mb-12">
      <h2 className="question-title text-(--color-primary) text-center">
        YSQ Schemas{" "}
        {ysqSubmittedAt && (
          <span className="text-gray-400">
            ({formatDate(ysqSubmittedAt)})
          </span>
        )}
      </h2>
      <table className="ysq-table w-full border-gray-200 text-sm rounded overflow-hidden shadow-md">
        <thead>
          <tr className="text-center bg-gray-200">
            <th className="border border-gray-300 p-2 w-1/12 md:w-1/12">
              Schema
            </th>
            <th
              data-testid="raw-header"
              className="border border-gray-300 p-0 w-1/12 md:w-1/12"
              onContextMenu={(event) => onHeaderRightClick(event, "raw")}
            >
              <ColumnToggle
                label="Raw"
                selected={selectedColumn === "raw"}
                className={headerTextClass("raw", selectedColumn)}
                onToggle={() => onHeaderClick("raw")}
              />
            </th>
            <th
              data-testid="456-header"
              className="border border-gray-300 p-0 w-1/12 md:w-1/12"
              onContextMenu={(event) => onHeaderRightClick(event, "456")}
            >
              <ColumnToggle
                label="4/5/6"
                selected={selectedColumn === "456"}
                className={headerTextClass("456", selectedColumn)}
                onToggle={() => onHeaderClick("456")}
              />
            </th>
            <th className="border border-gray-300 p-2 w-1/12 md:w-1/12">Max</th>
            <th className="border border-gray-300 p-2 w-4/12 md:w-8/12">
              Rating
            </th>
          </tr>
        </thead>
        <tbody>
          {YSQ_TABLE_SCHEMAS.map((schema) => {
            const { rawScore, score456, rating, highlightLevel } =
              getSchemaRowScores(schema.code, selectedColumn, ysq);

            const bgClass = highlightBackground(highlightLevel);

            return (
              <tr
                key={schema.code}
                className="text-center bg-(--color-block--white) hover:bg-(--color-selected-bg) transition"
              >
                <td className="border border-gray-300 p-2 font-medium text-center md:text-left">
                  <span className="hidden md:inline">
                    {schema.name} ({schema.code.toUpperCase()})
                  </span>
                  <span className="md:hidden font-bold">{schema.code.toUpperCase()}</span>
                </td>
                <td
                  className={`border border-gray-300 p-2 ${cellTextClass(
                    "raw",
                    selectedColumn
                  )}`}
                >
                  {rawScore}
                </td>
                <td
                  className={`border border-gray-300 p-2 ${cellTextClass(
                    "456",
                    selectedColumn
                  )}`}
                >
                  {score456}
                </td>
                <td className="border border-gray-300 p-2">{schema.max}</td>
                <td
                  className={`border border-gray-300 p-2 font-bold rating-cell ${bgClass}`}
                  data-rating={rating}
                >
                  {rating}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
