import FormStatusMessage from "./FormStatusMessage";
import FormButtonGroup from "./FormButtonGroup";
import FormActionButton from "./FormActionButton";
import type { ClientFormsStatus, FormProgress } from "../../backend/data/apiTypes";
import { FORM_TYPES, FORM_TITLES, FormType, isRepeatable } from "../../backend/data/formTypes";

type FormButtonsProps = {
  clientFormsStatus: Pick<ClientFormsStatus, "forms"> | null;
  onSend: (formType: FormType) => void;
  onRevoke: (formType: FormType) => void;
  formActionLoading: Record<FormType, boolean>;
  clientInactive: boolean;
  searchLoading?: boolean;
  onSendAll?: (formTypes: FormType[]) => void;
  formErrors?: Partial<Record<FormType, string>>;
};

export default function FormButtons({
  clientFormsStatus,
  onSend,
  onRevoke,
  formActionLoading,
  clientInactive,
  searchLoading = false,
  onSendAll,
  formErrors = {},
}: FormButtonsProps) {
  const clientExists = clientFormsStatus !== null;
  const formTypes = FORM_TYPES;

  const isFormLocked = (status: FormProgress | undefined, formType: FormType) =>
    !!status?.activeToken || (!!status?.submitted && !isRepeatable(formType));

  const sendableFormTypes = formTypes.filter((formType) => {
    const status = clientFormsStatus?.forms[formType];
    return (
      clientExists &&
      !clientInactive &&
      !isFormLocked(status, formType) &&
      !formActionLoading[formType] &&
      !searchLoading
    );
  });

  const sendAllDisabled =
    !clientExists ||
    sendableFormTypes.length === 0 ||
    Object.values(formActionLoading).some(Boolean) ||
    searchLoading;

  return (
    <>
      {onSendAll && (
        <div className="flex justify-center mb-4 w-full">
          <FormActionButton
            label="Send all"
            disabled={sendAllDisabled}
            onClick={() => onSendAll(sendableFormTypes)}
            testId="send-all-forms-button"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full justify-items-center">
        {formTypes.map((formType: FormType) => {
          const status = clientFormsStatus?.forms[formType];

          const sendDisabled =
            !clientExists ||
            clientInactive ||
            isFormLocked(status, formType) ||
            formActionLoading[formType] ||
            searchLoading;

          const revokeDisabled =
            !status?.activeToken ||
            clientInactive ||
            formActionLoading[formType] ||
            searchLoading;

          const sendLabel =
            isRepeatable(formType) && status?.submitted ? "Resend" : "Send";

          return (
            <div
              key={formType}
              className="form-card flex flex-col items-center justify-center border-4 border-(--color-border) py-4 px-2 rounded-xl min-h-37.5"
            >
              <h2 className="card-title text-lg font-semibold mb-3 text-center">
                {FORM_TITLES[formType]}
              </h2>

              <div className="flex space-x-3 w-full justify-center">
                <FormButtonGroup
                  sendDisabled={sendDisabled}
                  revokeDisabled={revokeDisabled}
                  onSend={() => onSend(formType)}
                  onRevoke={() => onRevoke(formType)}
                  sendLabel={sendLabel}
                  loadingSend={formActionLoading[formType]}
                  loadingRevoke={formActionLoading[formType]}
                  sendTestId={`send-${formType}-button`}
                  revokeTestId={`revoke-${formType}-button`}
                />
              </div>

              <div className="text-sm font-semibold text-gray-700 mt-3 text-center min-h-6">
                <FormStatusMessage
                  status={status}
                  formType={formType}
                  formActionLoading={formActionLoading}
                  clientInactive={clientInactive}
                />
              </div>

              {formErrors[formType] && (
                <p role="alert" className="text-sm font-semibold text-red-600 mt-2 text-center" data-testid={`form-error-${formType}`}>
                  {formErrors[formType]}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
