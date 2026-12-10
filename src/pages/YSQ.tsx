import { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import QuestionnaireForm from "../components/QuestionnaireForm";
import FormResetModal from "../components/modals/FormResetModal";
import InvalidTokenModal from "../components/modals/InvalidTokenModal";
import { Item } from "../data/YSQCommon";
import useYSQForm from "../hooks/useYSQForm";
import { YSQ_SECTIONS } from "../data/YSQSections";
import Question from "../components/YSQQuestions";
import YSQInstructions from "../components/YSQInstructions";
import Button from "../components/Button";
import { submitYSQForm } from "../api/formsFrontend";
import { submitFormWithToken } from "../utils/submitFormWithToken";
import RatingScaleTooltip from "../components/RatingScaleTooltip";

const YSQ_RATING_SCALE = [
  "1 - Completely untrue of me",
  "2 - Mostly untrue of me",
  "3 - Slightly more true than untrue",
  "4 - Moderately true of me",
  "5 - Mostly true of me",
  "6 - Describes me perfectly",
];

const YSQ = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [showInvalidTokenModal, setShowInvalidTokenModal] = useState(false);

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
  } = useYSQForm();

  const questionInputRefs = useRef<HTMLInputElement[]>([]);

  const handleArrowDown = (currentIndex: number) => {
    const nextInput = questionInputRefs.current[currentIndex + 1];
    nextInput?.focus();
  };

  const handleArrowUp = (currentIndex: number) => {
    const previousInput = questionInputRefs.current[currentIndex - 1];
    previousInput?.focus();
  };

  const onValidSubmit = () =>
    submitFormWithToken({
      token,
      answers,
      submitFn: submitYSQForm,
      setFormError,
      setShowInvalidTokenModal,
      navigate,
    });

  if (showInvalidTokenModal) {
    return <InvalidTokenModal />;
  }

  const allQuestions: Item[] = YSQ_SECTIONS.flatMap((schema) => schema.data);

  const renderQuestion = (question: Item, index: number) => (
    <Question
      key={question.id}
      item={question}
      value={answers[question.id]}
      onChange={(value) => handleChange(question.id, value)}
      showError={missingIds.includes(question.id)}
      ref={(inputRef) => {
        if (inputRef && !questionInputRefs.current.includes(inputRef)) {
          questionInputRefs.current.push(inputRef);
        }
      }}
      onArrowDown={() => handleArrowDown(index)}
      onArrowUp={() => handleArrowUp(index)}
    />
  );

  return (
    <>
      <RatingScaleTooltip title="YSQ Rating Scale" items={YSQ_RATING_SCALE} />

      <QuestionnaireForm
        questionnaire="YSQ"
        token={token}
        onSubmit={handleSubmit(onValidSubmit)}
      >
        <YSQInstructions />

        <div className="border-2 border-gray-400 divide-y divide-gray-400 rounded-lg">
          {allQuestions.map((question, index) =>
            renderQuestion(question, index)
          )}
        </div>

        <div className="min-h-[1.5rem] text-center mt-4">
          {formError && (
          <p role="alert" className="text-red-600 font-bold">
            {formError}
          </p>
        )}
        </div>

        <div className="flex justify-center mt-2 space-x-4">
          <Button type="submit" variant="primary">
            Submit
          </Button>
          <Button type="button" variant="danger" onClick={handleResetClick}>
            Reset
          </Button>
        </div>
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
};

export default YSQ;
