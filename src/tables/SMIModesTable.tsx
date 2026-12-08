import { FileText, Database } from "lucide-react";
import { formatDate } from "../utils/formatDate";
import { useState } from "react";
import { getCellData, smiModeLabel, type HighlightLevel } from "../utils/SMIHelpers";
import type { SmiScoreKey } from "../../backend/data/smiModes";
import SMISubmissionsModal from "../components/modals/SMISubmissionsModal";

type SMIModesTableProps = {
  openModal: () => void;
  submittedAt?: string;
  smiScores: Record<string, string | null>;
  setLocalSmiScores: React.Dispatch<
    React.SetStateAction<Record<string, string | null>>
  >;
  setLocalSmiSubmittedAt: React.Dispatch<
    React.SetStateAction<string | undefined>
  >;
};

const TABLE_ORDER: SmiScoreKey[] = [
  "smi_dp_score",
  "smi_ba_score",
  "smi_sa_score",
  "smi_ic_score",
  "smi_uc_score",
  "smi_vc_score",
  "smi_ac_score",
  "smi_ec_score",
  "smi_dss_score",
  "smi_cs_score",
  "smi_cc_score",
  "smi_dc_score",
  "smi_pp_score",
  "smi_ha_score",
];

const CHUNK_SIZE = 5;

const TABLE_ROWS: (SmiScoreKey | null)[][] = Array.from(
  { length: Math.ceil(TABLE_ORDER.length / CHUNK_SIZE) },
  (_, index) => {
    const chunk = TABLE_ORDER.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE);
    return [...chunk, ...Array<null>(CHUNK_SIZE - chunk.length).fill(null)];
  }
);

const CELL_BACKGROUND: Record<HighlightLevel, string> = {
  severe: "bg-red-300",
  highlight: "bg-yellow-200",
  none: "bg-[var(--color-block--grey)]",
};

export default function SMIModesTable({
  openModal,
  submittedAt,
  smiScores,
  setLocalSmiScores,
  setLocalSmiSubmittedAt,
}: SMIModesTableProps) {
  const [isSmiModalOpen, setIsSmiModalOpen] = useState(false);

  const handleOpenSmiModal = () => setIsSmiModalOpen(true);
  const handleCloseSmiModal = () => setIsSmiModalOpen(false);
  const handleOpenSummarySheet = () => openModal();

  const renderTableCell = (cell: SmiScoreKey | null, isLastCell: boolean) => {
    const data = cell ? getCellData(cell, smiScores) : null;
    const bgClass = CELL_BACKGROUND[data?.highlightLevel ?? "none"];

    return (
      <td
        key={cell ?? "actions"}
        className={`border-r border-gray-300 p-3 align-center ${
          isLastCell ? "bg-gray-100" : bgClass
        }`}
      >
        <div className="font-semibold text-sm text-gray-600">
          {cell && smiModeLabel(cell)}
        </div>
        {cell && (
          <div className="mt-4 text-[var(--color-secondary)] font-bold">
            {data?.display ?? "—"}
          </div>
        )}

        {isLastCell && (
          <div className="flex justify-center gap-4 mt-4">
            <button
              type="button"
              className="relative inline-flex justify-center group cursor-pointer bg-transparent border-0 p-0"
              onClick={handleOpenSummarySheet}
              aria-label="SMI score summary sheet"
            >
              <FileText className="w-10 h-10 text-gray-400 transition-colors duration-200 hover:text-gray-600" />
              <div className="absolute bottom-full hidden group-hover:block group-focus-visible:block bg-gray-700 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50">
                SMI score summary sheet
              </div>
            </button>

            <button
              type="button"
              data-testid="db-icon-desktop"
              className="relative inline-flex justify-center group cursor-pointer bg-transparent border-0 p-0"
              onClick={handleOpenSmiModal}
              aria-label="Previous SMI Submissions"
            >
              <Database className="w-10 h-10 text-gray-400 transition-colors duration-200 hover:text-gray-600" />
              <div className="absolute bottom-full hidden group-hover:block group-focus-visible:block bg-gray-700 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50">
                Previous SMI Submissions
              </div>
            </button>
          </div>
        )}
      </td>
    );
  };

  const renderMobileCell = (cell: SmiScoreKey) => {
    const data = getCellData(cell, smiScores);
    const bgClass = CELL_BACKGROUND[data?.highlightLevel ?? "none"];

    return (
      <div key={cell} className={`p-4 rounded ${bgClass}`}>
        <div className="font-semibold text-sm text-gray-600">{smiModeLabel(cell)}</div>
        <div className="mt-2 text-[var(--color-secondary)] font-bold">
          {data?.display ?? "—"}
        </div>
      </div>
    );
  };

  return (
    <section className="mb-12">
      <h2 className="question-title text-[var(--color-primary)] text-center text-2xl md:text-[18px]">
        SMI Modes{" "}
        {submittedAt && (
          <span className="text-gray-400">
            ({formatDate(submittedAt)})
          </span>
        )}
      </h2>

      {/* Desktop Table */}
      <table className="hidden lg:table w-full table-fixed text-center text-sm rounded overflow-hidden shadow-sm">
        <tbody>
          {TABLE_ROWS.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-gray-300">
              {row.map((cell, index) =>
                renderTableCell(cell, rowIndex === TABLE_ROWS.length - 1 && index === row.length - 1)
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:hidden text-center gap-2 mt-4">
        {TABLE_ORDER.map(renderMobileCell)}

        <div className="p-4 rounded bg-gray-100 border border-gray-300 flex flex-col items-center justify-center col-span-2 sm:col-span-1 gap-4">
          <button
            type="button"
            className="relative inline-flex justify-center group cursor-pointer bg-transparent border-0 p-0"
            onClick={handleOpenSummarySheet}
            aria-label="SMI score summary sheet"
          >
            <FileText className="w-10 h-10 text-gray-400 transition-colors duration-200 hover:text-gray-600" />
            <div className="absolute bottom-full hidden group-hover:block group-focus-visible:block bg-gray-700 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50">
              SMI score summary sheet
            </div>
          </button>

          <button
            type="button"
            data-testid="db-icon-mobile"
            className="relative inline-flex justify-center group cursor-pointer bg-transparent border-0 p-0"
            onClick={handleOpenSmiModal}
            aria-label="Previous SMI Submissions"
          >
            <Database className="w-10 h-10 text-gray-400 transition-colors duration-200 hover:text-gray-600" />
            <div className="absolute bottom-full hidden group-hover:block group-focus-visible:block bg-gray-700 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50">
              Previous SMI Submissions
            </div>
          </button>
        </div>
      </div>

      <SMISubmissionsModal
        isOpen={isSmiModalOpen}
        onClose={handleCloseSmiModal}
        setLocalSmiScores={setLocalSmiScores}
        setLocalSmiSubmittedAt={setLocalSmiSubmittedAt}
      />
    </section>
  );
}
