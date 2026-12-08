import type { SmiScoreKey } from "../../backend/data/smiModes";
import { smiModeLabel } from "../utils/SMIHelpers";
import type { BoundaryResult } from "../utils/SMIUtils";

type SMIModesScoreSummaryCardsProps = {
  modeGroups: { label: string; items: SmiScoreKey[] }[];
  smiTableData: Record<string, BoundaryResult>;
};

export default function SMIModesScoreSummaryCards({
  modeGroups,
  smiTableData,
}: SMIModesScoreSummaryCardsProps) {
  function getColumn(mode: SmiScoreKey) {
    return smiTableData[mode]?.column || "";
  }

  return (
    <div className="space-y-4 lg:hidden">
      {modeGroups.map(({ label, items }) => (
        <div
          key={label}
          className="border-2 border-gray-300 rounded-lg p-4 shadow-sm bg-white"
        >
          <h3 className="card-title text-center text-gray-500 text-lg font-semibold mb-3">
            {label}
          </h3>
          <ul className="space-y-1">
            {items.map((mode) => (
              <li
                key={mode}
                className="flex flex-row items-center max-[480px]:flex-col max-[480px]:items-start"
              >
                <span className="font-medium">{smiModeLabel(mode)}:</span>
                <span className="font-bold text-gray-500">
                  {getColumn(mode)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
