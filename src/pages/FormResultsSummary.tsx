import PageTitle from "../components/PageTitle";
import SMISummaryModal from "../components/modals/SMISummaryModal";
import { formatDateOnly } from "../utils/formatDate";
import ScoreCard from "../components/BecksBurnsScoreCard";
import SMIModesTable from "../tables/SMIModesTable";
import YSQSchemasTable from "../tables/YSQSchemasTable";
import { Printer } from "lucide-react";
import { useState } from "react";
import ProtectedAccess from "../components/ProtectedAccess";
import { BECKS_MODERATE_MAX } from "../../backend/utils/becksScoreUtils";
import { BURNS_MODERATE_MAX } from "../../backend/utils/burnsScoreUtils";
import { useNavigate } from "react-router-dom";
import { useClientContext } from "../context/ClientContext";
import { parseScore } from "../utils/parseScores";
import Button from "../components/Button";

const FormResultsSummary = () => {
  const [selectedColumn, setSelectedColumn] = useState<"raw" | "456" | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { clientFormsStatus } = useClientContext();
  const [localSmiScores, setLocalSmiScores] = useState(
    clientFormsStatus?.scores?.smi ?? {}
  );
  const [localSmiSubmittedAt, setLocalSmiSubmittedAt] = useState(
    clientFormsStatus?.forms?.SMI?.submittedAt
  );

  const navigate = useNavigate();

  const onHeaderClick = (column: "raw" | "456") => setSelectedColumn(column);

  const onHeaderRightClick = (
    event: React.MouseEvent<HTMLElement>,
    column: "raw" | "456"
  ) => {
    event.preventDefault();
    if (selectedColumn === column) setSelectedColumn(null);
  };

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  const ysqSubmittedAt = clientFormsStatus?.forms?.YSQ?.submittedAt;

  const { score: bdiScore, label: bdiLabel } = parseScore(
    clientFormsStatus?.scores?.bdi?.bdi_score ?? null
  );
  const { score: baiScore, label: baiLabel } = parseScore(
    clientFormsStatus?.scores?.bai?.bai_score ?? null
  );

  return (
    <ProtectedAccess>
      <PageTitle title="Summary sheet" />
      <div className="outer-container bg-[var(--color-block--white)] text-[var(--color-link)] font-sans">
        <div className="flex items-center justify-between p-2 no-print">
          <Button
            className="button button--small"
            onClick={() => navigate("/")}
            aria-label="Go to Dashboard"
          >
            Dashboard
          </Button>
          <div className="relative group">
            <Button
              onClick={() => window.print()}
              aria-label="Print page"
              aria-describedby="print-tip"
              className="p-2 text-gray-500 hover:text-gray-700 transition-colors duration-200 cursor-pointer"
            >
              <Printer className="w-8 h-8" aria-hidden="true" />
            </Button>
            <span
              id="print-tip"
              role="tooltip"
              className="absolute top-full right-0 mt-1 w-36 p-2 bg-gray-700 text-white text-xs rounded opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 transition-opacity duration-300 z-50"
            >
              Tip: If multiple pages, try scaling to 60%
            </span>
          </div>
        </div>

        <h1 className="title text-center p-4 pt-0 max-w-2xl mx-auto">
          SMI/YSQ/BAI/BDI Summary Sheet
        </h1>

        <div className="client-info mb-6 font-medium text-[var(--color-link)] text-base md:text-lg">
          <div>
            <strong>Client:</strong> {clientFormsStatus?.clientName ?? ""}
          </div>
          <div>
            <strong>Date of Birth:</strong>{" "}
            {clientFormsStatus?.clientDob
              ? formatDateOnly(clientFormsStatus.clientDob)
              : ""}
          </div>
        </div>

        <SMIModesTable
          openModal={openModal}
          submittedAt={localSmiSubmittedAt}
          smiScores={localSmiScores}
          setLocalSmiScores={setLocalSmiScores}
          setLocalSmiSubmittedAt={setLocalSmiSubmittedAt}
        />

        <YSQSchemasTable
          selectedColumn={selectedColumn}
          onHeaderClick={onHeaderClick}
          onHeaderRightClick={onHeaderRightClick}
          ysqSubmittedAt={
            ysqSubmittedAt ? new Date(ysqSubmittedAt).toISOString() : undefined
          }
          ysqScores={clientFormsStatus?.scores?.ysq}
          ysq456Scores={clientFormsStatus?.scores?.ysq456}
        />

        <section className="score-cards-container flex flex-row justify-center items-center gap-4 max-w-xl lg:max-w-2xl mx-auto">
          {[
            {
              title: "BAI",
              value: baiScore !== null ? `${baiScore} (${baiLabel})` : "___",
              submittedAt: clientFormsStatus?.forms.BURNS?.submittedAt,
              highlight: baiScore !== null && baiScore > BURNS_MODERATE_MAX,
            },
            {
              title: "BDI",
              value: bdiScore !== null ? `${bdiScore} (${bdiLabel})` : "___",
              submittedAt: clientFormsStatus?.forms.BECKS?.submittedAt,
              highlight: bdiScore !== null && bdiScore > BECKS_MODERATE_MAX,
            },
          ].map(({ title, value, submittedAt, highlight }) => (
            <ScoreCard
              key={title}
              title={title}
              value={value}
              submittedAt={submittedAt}
              highlight={highlight}
            />
          ))}
        </section>

        <SMISummaryModal
          isOpen={isModalOpen}
          onClose={closeModal}
          smiScores={localSmiScores}
          submittedAt={localSmiSubmittedAt}
          clientName={clientFormsStatus?.clientName}
          clientDob={clientFormsStatus?.clientDob}
        />
      </div>
    </ProtectedAccess>
  );
};

export default FormResultsSummary;
