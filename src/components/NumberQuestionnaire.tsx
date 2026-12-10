import { useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import QuestionnaireForm from "./QuestionnaireForm";
import QuestionnaireActions from "./QuestionnaireActions";
import FormResetModal from "./modals/FormResetModal";
import InvalidTokenModal from "./modals/InvalidTokenModal";
import RatingScaleTooltip from "./RatingScaleTooltip";
import NumberQuestion, { type NumberItem, type NumberQuestionnaire as Questionnaire } from "./NumberQuestion";
import useQuestionnaireForm from "../hooks/useQuestionnaireForm";
import useSubmitWithToken from "../hooks/useSubmitWithToken";
import type { SubmitAnswers } from "../api/formsFrontend";

const ANSWER_VALUES = [1, 2, 3, 4, 5, 6] as const;

type NumberQuestionnaireProps = {
  questionnaire: Questionnaire;
  items: NumberItem[];
  instructions: ReactNode;
  ratingScale: { title: string; items: string[] };
  submitFn: SubmitAnswers;
};

export default function NumberQuestionnaire({
  questionnaire,
  items,
  instructions,
  ratingScale,
  submitFn,
}: NumberQuestionnaireProps) {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [showInvalidTokenModal, setShowInvalidTokenModal] = useState(false);
  const { submitting, submit } = useSubmitWithToken();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    answers,
    formError,
    missingIds,
    resetModalOpen,
    resetModalClosing,
    handleChange,
    handleSubmit,
    handleResetClick,
    confirmReset,
    cancelReset,
    handleModalCloseFinished,
    setFormError,
  } = useQuestionnaireForm(items, ANSWER_VALUES);

  const focusQuestion = (index: number) => inputRefs.current[index]?.focus();

  const onValidSubmit = () =>
    submit({ token, answers, submitFn, setFormError, setShowInvalidTokenModal, navigate });

  if (showInvalidTokenModal) {
    return <InvalidTokenModal />;
  }

  return (
    <>
      <RatingScaleTooltip title={ratingScale.title} items={ratingScale.items} />

      <QuestionnaireForm questionnaire={questionnaire} token={token} onSubmit={handleSubmit(onValidSubmit)}>
        {instructions}

        <div className="border-2 border-gray-400 divide-y divide-gray-400 rounded-lg">
          {items.map((item, index) => (
            <NumberQuestion
              key={item.id}
              questionnaire={questionnaire}
              item={item}
              value={answers[item.id]}
              onChange={(value) => handleChange(item.id, value)}
              showError={missingIds.includes(item.id)}
              ref={(input) => {
                inputRefs.current[index] = input;
              }}
              onArrowDown={() => focusQuestion(index + 1)}
              onArrowUp={() => focusQuestion(index - 1)}
            />
          ))}
        </div>

        <QuestionnaireActions formError={formError} submitting={submitting} onReset={handleResetClick} />
      </QuestionnaireForm>

      {resetModalOpen && (
        <FormResetModal
          onConfirm={confirmReset}
          onCancel={cancelReset}
          closing={resetModalClosing}
          onCloseFinished={handleModalCloseFinished}
        />
      )}
    </>
  );
}
