import { useEffect, useRef, useState } from "react";
import { formatDate, formatDateOnly } from "../../utils/formatDate";
import Modal from "../Modal";
import Button from "../Button";
import { SMI_SCORE_KEYS, type SmiScoreKey } from "../../../backend/data/smiModes";
import type { SmiSubmission } from "../../../backend/data/apiTypes";
import { classifyBoundaryAndAlignment, type BoundaryResult } from "../../utils/SMIUtils";
import SMIModesScoreSummaryTable from "../../tables/SMIModesTableScores";
import SMIModesScoreSummaryCards from "../../tables/SMIModesScoreSummaryCards";

const MODE_GROUPS: { label: string; items: SmiScoreKey[] }[] = [
  {
    label: "Child Modes",
    items: ["smi_vc_score", "smi_ac_score", "smi_ec_score", "smi_ic_score", "smi_uc_score", "smi_cc_score"],
  },
  { label: "Coping Modes", items: ["smi_cs_score", "smi_dp_score", "smi_dss_score"] },
  { label: "Overcompensating Modes", items: ["smi_sa_score", "smi_ba_score"] },
  { label: "Parent Modes", items: ["smi_pp_score", "smi_dc_score"] },
  { label: "Healthy Adult Mode", items: ["smi_ha_score"] },
];

type SMISummaryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  smi: SmiSubmission | null;
  clientName?: string | null;
  clientDob?: string | null;
};

export default function SMISummaryModal({
  isOpen,
  onClose,
  smi,
  clientName,
  clientDob,
}: SMISummaryModalProps) {
  const [closing, setClosing] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const formattedDob = formatDateOnly(clientDob);
  const formattedSubmittedAt = smi?.submittedAt ? `(${formatDate(smi.submittedAt)})` : "";

  useEffect(() => {
    if (!isOpen) setClosing(true);
    else setClosing(false);
  }, [isOpen]);

  function handleCloseFinished() {
    setClosing(false);
    onClose();
  }

  function handleOverlayClick() {
    setClosing(true);
  }

  function handleCloseButtonClick() {
    setClosing(true);
  }

  if (!isOpen) return null;

  const smiTableData: Record<string, BoundaryResult> = Object.fromEntries(
    SMI_SCORE_KEYS.map((key) => [key, classifyBoundaryAndAlignment(smi?.scores[key].score, key)])
  );

  return (
    <Modal
      closing={closing}
      ariaLabelledBy="smi-summary-title"
      onCloseFinished={handleCloseFinished}
      className="wide-modal"
      onOverlayClick={handleOverlayClick}
    >
      <div
        ref={modalRef}
        data-testid="smi-modal"
        className="max-h-[80vh] overflow-y-auto p-4 pt-0 text-gray-800"
      >
        <h2 className="title p-4" id="smi-summary-title">
          SMI Score Summary Sheet{" "}
          {formattedSubmittedAt && (
            <span className="text-gray-400 text-[1.5rem] smi-completion-date">
              {formattedSubmittedAt}
            </span>
          )}
        </h2>

        <div className="text-left mb-4 space-y-2">
          <p className="text-sm">
            <strong>Client:</strong> {clientName}
          </p>
          <p className="text-sm">
            <strong>Date of Birth:</strong> {formattedDob}
          </p>
        </div>

        <section className="mt-4 text-sm text-left space-y-8">
          {MODE_GROUPS.map(({ label, items }) => (
            <SMIModesScoreSummaryTable
              key={label}
              label={label}
              items={items}
              smiTableData={smiTableData}
            />
          ))}

          <SMIModesScoreSummaryCards
            modeGroups={MODE_GROUPS}
            smiTableData={smiTableData}
          />

          <p className="mt-4 text-xs italic text-gray-600">
            * These 2 modes are scored in reverse: the higher the score, the
            healthier the patient is. The interpretation grid takes this into
            account by reversing the scoring: “high” scores indicate lower
            health. Thus, for all 14 modes, the further to the right a score is
            on the grid, the less healthy the patient is.
          </p>

          <div className="flex justify-center">
            <Button
              onClick={handleCloseButtonClick}
              data-testid="internal-close-button"
            >
              Close
            </Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
