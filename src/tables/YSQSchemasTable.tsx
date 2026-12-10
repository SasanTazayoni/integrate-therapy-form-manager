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

type YSQSchemasTableProps = {
  selectedColumn: SelectedColumn;
  onHeaderClick: (column: "raw" | "456") => void;
  onHeaderRightClick: (
    event: React.MouseEvent<HTMLElement>,
    column: "raw" | "456"
  ) => void;
  ysq?: YsqScores | null;
};

export default function YSQSchemasTable({
  selectedColumn,
  onHeaderClick,
  onHeaderRightClick,
  ysq,
}: YSQSchemasTableProps) {
  const ysqSubmittedAt = ysq?.submittedAt;

  return (
    <section className="mb-12">
      <h2 className="question-title text-[var(--color-primary)] text-center">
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
              className={`border border-gray-300 p-2 w-1/12 md:w-1/12 cursor-pointer select-none ${headerTextClass(
                "raw",
                selectedColumn
              )}`}
              onClick={() => onHeaderClick("raw")}
              onContextMenu={(event) => onHeaderRightClick(event, "raw")}
            >
              Raw
            </th>
            <th
              data-testid="456-header"
              className={`border border-gray-300 p-2 w-1/12 md:w-1/12 cursor-pointer select-none ${headerTextClass(
                "456",
                selectedColumn
              )}`}
              onClick={() => onHeaderClick("456")}
              onContextMenu={(event) => onHeaderRightClick(event, "456")}
            >
              4/5/6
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

            const bgClass =
              highlightLevel === "severe"
                ? "bg-red-300"
                : highlightLevel === "highlight"
                ? "bg-yellow-200"
                : "";

            return (
              <tr
                key={schema.code}
                className="text-center bg-[var(--color-block--white)] hover:bg-[var(--color-selected-bg)] transition"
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
