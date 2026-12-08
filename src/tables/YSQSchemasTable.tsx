import React from "react";
import { formatDate } from "../utils/formatDate";
import {
  headerTextClass,
  cellTextClass,
  getSchemaRowScores,
  type SelectedColumn,
  type YSQTableSchema,
} from "../utils/YSQHelpers";

type YSQSchemasTableProps = {
  selectedColumn: SelectedColumn;
  onHeaderClick: (column: "raw" | "456") => void;
  onHeaderRightClick: (
    event: React.MouseEvent<HTMLElement>,
    column: "raw" | "456"
  ) => void;
  ysqSubmittedAt?: string;
  ysqScores?: Record<string, string | null>;
  ysq456Scores?: Record<string, string | null>;
};

export default function YSQSchemasTable({
  selectedColumn,
  onHeaderClick,
  onHeaderRightClick,
  ysqSubmittedAt,
  ysqScores = {},
  ysq456Scores = {},
}: YSQSchemasTableProps) {
  const schemas: YSQTableSchema[] = [
    { name: "Emotional Deprivation", code: "ED", max: 54 },
    { name: "Abandonment", code: "AB", max: 102 },
    { name: "Mistrust/Abuse", code: "MA", max: 102 },
    { name: "Social Isolation", code: "SI", max: 60 },
    { name: "Defectiveness/Shame", code: "DS", max: 90 },
    { name: "Failure", code: "FA", max: 54 },
    { name: "Dependence/Incompetence", code: "DI", max: 90 },
    { name: "Vulnerability to Harm", code: "VU", max: 72 },
    { name: "Enmeshment/Under-Developed Self", code: "EU", max: 66 },
    { name: "Subjugation", code: "SB", max: 60 },
    { name: "Self-Sacrifice", code: "SS", max: 102 },
    { name: "Emotional Inhibition", code: "EI", max: 54 },
    { name: "Unrelenting Standards", code: "US", max: 96 },
    { name: "Entitlement/Grandiosity", code: "ET", max: 66 },
    { name: "Insufficient Self-Control", code: "IS", max: 90 },
    { name: "Approval Seeking", code: "AS", max: 84 },
    { name: "Negativity/Pessimism", code: "NP", max: 66 },
    { name: "Punitiveness", code: "PU", max: 84 },
  ];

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
          {schemas.map((schema) => {
            const { rawScore, score456, rating, highlightLevel } =
              getSchemaRowScores(schema, selectedColumn, ysqScores, ysq456Scores);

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
                    {schema.name} ({schema.code})
                  </span>
                  <span className="md:hidden font-bold">{schema.code}</span>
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
