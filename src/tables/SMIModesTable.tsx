import { FileText, Database, type LucideIcon } from "lucide-react";
import { formatDate } from "../utils/formatDate";
import { useState } from "react";
import { getCellData, smiModeLabel } from "../utils/SMIHelpers";
import { highlightBackground } from "../utils/highlight";
import type { SmiScoreKey } from "../../backend/data/smiModes";
import { SMI_TABLE_ORDER } from "../data/SMIDisplay";
import type { SmiSubmission } from "../../backend/data/apiTypes";
import SMISubmissionsModal from "../components/modals/SMISubmissionsModal";

type SMIModesTableProps = {
  openModal: () => void;
  smi: SmiSubmission | null;
  onSelectSubmission: (submission: SmiSubmission) => void;
};

const CHUNK_SIZE = 5;

const TABLE_ROWS: (SmiScoreKey | null)[][] = Array.from(
  { length: Math.ceil(SMI_TABLE_ORDER.length / CHUNK_SIZE) },
  (_, index) => {
    const chunk = SMI_TABLE_ORDER.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE);
    return [...chunk, ...Array<null>(CHUNK_SIZE - chunk.length).fill(null)];
  }
);

const UNHIGHLIGHTED_CELL = "bg-(--color-block--grey)";

type TooltipIconButtonProps = {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  testId?: string;
};

function TooltipIconButton({ icon: Icon, label, onClick, testId }: TooltipIconButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      className="relative inline-flex justify-center group cursor-pointer bg-transparent border-0 p-0"
      onClick={onClick}
      aria-label={label}
    >
      <Icon className="w-10 h-10 text-gray-400 transition-colors duration-200 hover:text-gray-600" />
      <span
        aria-hidden="true"
        className="absolute bottom-full hidden group-hover:block group-focus-visible:block bg-gray-700 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50"
      >
        {label}
      </span>
    </button>
  );
}

type SMIActionButtonsProps = {
  layout: "desktop" | "mobile";
  onOpenSummarySheet: () => void;
  onOpenSubmissions: () => void;
};

function SMIActionButtons({ layout, onOpenSummarySheet, onOpenSubmissions }: SMIActionButtonsProps) {
  return (
    <>
      <TooltipIconButton icon={FileText} label="SMI score summary sheet" onClick={onOpenSummarySheet} />
      <TooltipIconButton
        icon={Database}
        label="Previous SMI Submissions"
        onClick={onOpenSubmissions}
        testId={`db-icon-${layout}`}
      />
    </>
  );
}

export default function SMIModesTable({
  openModal,
  smi,
  onSelectSubmission,
}: SMIModesTableProps) {
  const submittedAt = smi?.submittedAt;
  const [isSmiModalOpen, setIsSmiModalOpen] = useState(false);

  const handleOpenSmiModal = () => setIsSmiModalOpen(true);
  const handleCloseSmiModal = () => setIsSmiModalOpen(false);
  const handleOpenSummarySheet = () => openModal();

  const renderTableCell = (cell: SmiScoreKey | null, isLastCell: boolean) => {
    const data = cell ? getCellData(cell, smi) : null;
    const bgClass = highlightBackground(data?.highlightLevel ?? "none", UNHIGHLIGHTED_CELL);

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
          <div className="mt-4 text-(--color-secondary) font-bold">
            {data?.display ?? "—"}
          </div>
        )}

        {isLastCell && (
          <div className="flex justify-center gap-4 mt-4">
            <SMIActionButtons
              layout="desktop"
              onOpenSummarySheet={handleOpenSummarySheet}
              onOpenSubmissions={handleOpenSmiModal}
            />
          </div>
        )}
      </td>
    );
  };

  const renderMobileCell = (cell: SmiScoreKey) => {
    const data = getCellData(cell, smi);
    const bgClass = highlightBackground(data?.highlightLevel ?? "none", UNHIGHLIGHTED_CELL);

    return (
      <div key={cell} className={`p-4 rounded ${bgClass}`}>
        <div className="font-semibold text-sm text-gray-600">{smiModeLabel(cell)}</div>
        <div className="mt-2 text-(--color-secondary) font-bold">
          {data?.display ?? "—"}
        </div>
      </div>
    );
  };

  return (
    <section className="mb-12">
      <h2 className="question-title text-(--color-primary) text-center text-2xl md:text-[18px]">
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
        {SMI_TABLE_ORDER.map(renderMobileCell)}

        <div className="p-4 rounded bg-gray-100 border border-gray-300 flex flex-col items-center justify-center col-span-2 sm:col-span-1 gap-4">
          <SMIActionButtons
            layout="mobile"
            onOpenSummarySheet={handleOpenSummarySheet}
            onOpenSubmissions={handleOpenSmiModal}
          />
        </div>
      </div>

      <SMISubmissionsModal
        isOpen={isSmiModalOpen}
        onClose={handleCloseSmiModal}
        onSelect={onSelectSubmission}
      />
    </section>
  );
}
