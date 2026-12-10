import { useState, useEffect } from "react";
import { Loader } from "lucide-react";
import { useClientContext } from "../../context/ClientContext";
import { fetchAllSmiForms } from "../../api/formsFrontend";
import { formatDate } from "../../utils/formatDate";
import type { SmiHistoryResponse, SmiSubmission } from "../../../backend/data/apiTypes";
import Modal from "../Modal";
import Button from "../Button";

type SMISubmissionsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (submission: SmiSubmission) => void;
};

export default function SMISubmissionsModal({
  isOpen,
  onClose,
  onSelect,
}: SMISubmissionsModalProps) {
  const { email } = useClientContext();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [smiForms, setSmiForms] = useState<SmiHistoryResponse["smiForms"]>([]);

  useEffect(() => {
    if (!isOpen) return;

    const fetchForms = async () => {
      if (!email) {
        setError("No client email available.");
        setSmiForms([]);
        return;
      }

      setLoading(true);
      setError(null);

      const result = await fetchAllSmiForms(email);
      const forms = result.ok ? result.data.smiForms : [];

      setSmiForms(forms);
      if (!result.ok) setError("Failed to fetch SMI submissions.");
      else if (forms.length === 0) setError("No SMI submissions found.");
      setLoading(false);
    };

    fetchForms();
  }, [isOpen, email]);

  if (!isOpen) return null;

  return (
    <Modal
      ariaLabelledBy="smi-submissions-title"
      onOverlayClick={onClose}
    >
      <div className="items-center mb-4">
        <h2
          id="smi-submissions-title"
          className="text-lg font-bold text-center"
        >
          Previous SMI Submissions
        </h2>
      </div>

      {loading && (
        <div className="flex justify-center py-4" data-testid="smi-loading" role="status">
          <Loader className="w-6 h-6 text-gray-500 animate-spin" aria-hidden="true" />
          <span className="sr-only">Loading previous SMI submissions…</span>
        </div>
      )}

      {error && (
        <p className="text-red-600 mb-2" data-testid="smi-error">
          {error}
        </p>
      )}

      {!loading && !error && smiForms.length === 0 && (
        <p className="text-gray-600" data-testid="smi-empty">
          No previous SMI submissions found.
        </p>
      )}

      {!loading && smiForms.length > 0 && (
        <ul className="space-y-2 mb-2" data-testid="smi-form-list">
          {smiForms.map((form) => (
            <li key={form.id} data-testid={`smi-form-${form.id}`}>
              <button
                type="button"
                onClick={() => onSelect(form)}
                className="bg-transparent border-0 p-0 cursor-pointer text-blue-500 hover:text-blue-700"
                data-testid={`smi-form-item-${form.id}`}
              >
                {formatDate(form.submittedAt)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-center mt-4">
        <Button onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
