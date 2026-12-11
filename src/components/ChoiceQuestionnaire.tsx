import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import QuestionnaireForm from "./QuestionnaireForm";
import FormResetModal from "./modals/FormResetModal";
import InvalidTokenModal from "./modals/InvalidTokenModal";
import ChoiceQuestion from "./ChoiceQuestion";
import useQuestionnaireForm from "../hooks/useQuestionnaireForm";
import useWarnBeforeLeaving from "../hooks/useWarnBeforeLeaving";
import type { Answers, SubmitAnswers } from "../api/formsFrontend";
import useSubmitWithToken from "../hooks/useSubmitWithToken";
import QuestionnaireActions from "./QuestionnaireActions";
import { CLEAR_ANSWER_HINT } from "../constants/messages";

const ANSWER_VALUES = [0, 1, 2, 3] as const;

type ChoiceItem = {
  id: string | number;
  category?: string;
  options: readonly { value: number; text: string }[];
};

type ChoiceQuestionnaireProps<Item extends ChoiceItem> = {
  questionnaire: "BECKS" | "BURNS";
  items: Item[];
  titleOf: (item: Item) => string;
  submitFn: SubmitAnswers;
};

export default function ChoiceQuestionnaire<Item extends ChoiceItem>({
  questionnaire,
  items,
  titleOf,
  submitFn,
}: ChoiceQuestionnaireProps<Item>) {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [showInvalidTokenModal, setShowInvalidTokenModal] = useState(false);
  const { submitting, submit } = useSubmitWithToken();

  const {
    answers,
    hasAnswers,
    formError,
    resetModalOpen,
    resetModalClosing,
    handleChange,
    handleSubmit,
    handleResetClick,
    confirmReset,
    cancelReset,
    handleModalCloseFinished,
    setFormError,
    missingIds,
  } = useQuestionnaireForm(items, ANSWER_VALUES);

  useWarnBeforeLeaving(hasAnswers && !showInvalidTokenModal);

  const onValidSubmit = (completeAnswers: Answers) =>
    submit({
      token,
      answers: completeAnswers,
      submitFn,
      setFormError,
      setShowInvalidTokenModal,
      navigate,
    });

  if (showInvalidTokenModal) {
    return <InvalidTokenModal />;
  }

  return (
    <QuestionnaireForm
      questionnaire={questionnaire}
      token={token}
      onSubmit={handleSubmit(onValidSubmit)}
    >
      <p className="text-center text-sm text-gray-600 mb-4">{CLEAR_ANSWER_HINT}</p>

      <div className="questionnaire">
        {items.map((item, index) => {
          const startsCategory = item.category !== undefined && items[index - 1]?.category !== item.category;

          return (
            <div key={item.id} className={item.category ? "mb-2 md:mb-6 sm:mb-4" : undefined}>
              {startsCategory && (
                <h2 className="text-gray-600 text-base md:text-2xl mt-5 mb-6 font-semibold text-center">
                  {item.category}
                </h2>
              )}

              <ChoiceQuestion
                id={item.id}
                title={titleOf(item)}
                options={item.options}
                answer={answers[item.id]}
                missing={missingIds.includes(item.id)}
                onChange={handleChange}
              />
            </div>
          );
        })}
      </div>

      <QuestionnaireActions formError={formError} submitting={submitting} onReset={handleResetClick} />

      {resetModalOpen && (
        <FormResetModal
          onConfirm={confirmReset}
          onCancel={cancelReset}
          closing={resetModalClosing}
          onCloseFinished={handleModalCloseFinished}
        />
      )}
    </QuestionnaireForm>
  );
}
