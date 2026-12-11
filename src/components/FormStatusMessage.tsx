import { Loader2 } from "lucide-react";
import type { FormProgress } from "../../backend/data/apiTypes";
import type { FormType } from "../../backend/data/formTypes";
import { formatDate } from "../utils/formatDate";

type Props = {
  status?: FormProgress;
  formType: FormType;
  formActionLoading: Record<FormType, boolean>;
  clientInactive: boolean;
};

export default function FormStatusMessage({
  status,
  formType,
  formActionLoading,
  clientInactive,
}: Props) {
  if (formActionLoading[formType]) {
    return (
      <span className="text-blue-600 flex justify-center items-center gap-2">
        <Loader2 className="animate-spin h-5 w-5" />
        Loading...
      </span>
    );
  }

  if (!status) {
    return <span className="text-gray-500">No data found</span>;
  }

  if (clientInactive) {
    return (
      <span className="text-gray-500">Client is currently deactivated</span>
    );
  }

  if (status.revokedAt) {
    return (
      <span className="text-gray-500">
        Form revoked on <strong>{formatDate(status.revokedAt)}</strong>
      </span>
    );
  }

  if (status.activeToken) {
    return (
      <span className="text-gray-500">
        Form sent on <strong>{formatDate(status.tokenSentAt)}</strong>{" "}
        pending response...
      </span>
    );
  }

  if (status.submitted) {
    return (
      <span className="text-gray-500">
        Form submitted on <strong>{formatDate(status.submittedAt)}</strong>
      </span>
    );
  }

  const expired =
    !!status.tokenExpiresAt && new Date(status.tokenExpiresAt) < new Date();

  if (expired) {
    return (
      <span className="text-gray-500">
        Form expired on <strong>{formatDate(status.tokenExpiresAt)}</strong>
      </span>
    );
  }

  return <span className="text-gray-500">Form not yet sent</span>;
}
