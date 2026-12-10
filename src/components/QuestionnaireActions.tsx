import Button from "./Button";
import { SUBMITTING_MESSAGE } from "../constants/messages";
import { QUESTIONNAIRE_ERROR_ID } from "../constants/elementIds";

type QuestionnaireActionsProps = {
  formError: string | null;
  submitting: boolean;
  onReset: () => void;
};

export default function QuestionnaireActions({ formError, submitting, onReset }: QuestionnaireActionsProps) {
  return (
    <>
      <div className="min-h-6 text-center mt-4">
        {formError && (
          <p id={QUESTIONNAIRE_ERROR_ID} role="alert" className="text-red-600 font-bold">
            {formError}
          </p>
        )}
        <p role="status" className="text-gray-600">
          {submitting && !formError ? SUBMITTING_MESSAGE : ""}
        </p>
      </div>

      <div className="flex justify-center mt-2 space-x-4">
        <Button type="submit" variant="primary" loading={submitting}>
          Submit
        </Button>

        <Button type="button" variant="danger" onClick={onReset} disabled={submitting}>
          Reset
        </Button>
      </div>
    </>
  );
}
