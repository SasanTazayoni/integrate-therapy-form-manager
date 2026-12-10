import { useState, useMemo, useCallback } from "react";
import { ANSWER_ALL_QUESTIONS_MESSAGE } from "../constants/messages";
import type { Answers } from "../api/formsFrontend";

export default function useQuestionnaireForm<
  ItemId extends string | number,
  AnswerValue extends number
>(items: { id: ItemId }[], validValues: readonly AnswerValue[]) {
  const [answers, setAnswers] = useState<Partial<Record<ItemId, AnswerValue>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetModalClosing, setResetModalClosing] = useState(false);
  const [missingIds, setMissingIds] = useState<ItemId[]>([]);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (answers[item.id] ?? 0), 0),
    [answers, items]
  );

  const handleChange = useCallback((id: ItemId, value: number | undefined) => {
    if (value === undefined) {
      setAnswers((previous) => ({ ...previous, [id]: undefined }));
    } else {
      if (!(validValues as readonly number[]).includes(value)) {
        console.warn(`Invalid answer value: ${value}`);
        return;
      }
      setAnswers((previous) => ({ ...previous, [id]: value as AnswerValue }));
      setMissingIds((previous) => previous.filter((missingId) => missingId !== id));
    }
  }, [validValues]);

  const handleSubmit = (onValidSubmit: (completeAnswers: Answers) => void) => (event: React.FormEvent) => {
    event.preventDefault();
    const completeAnswers: Answers = {};
    const unansweredIds: ItemId[] = [];
    for (const item of items) {
      const answer = answers[item.id];
      if (answer === undefined) unansweredIds.push(item.id);
      else completeAnswers[item.id] = answer;
    }

    if (unansweredIds.length > 0) {
      setMissingIds(unansweredIds);
      setFormError(ANSWER_ALL_QUESTIONS_MESSAGE);
      return;
    }

    setFormError(null);
    setMissingIds([]);
    onValidSubmit(completeAnswers);
  };

  const handleResetClick = () => setResetModalOpen(true);

  const confirmReset = () => {
    setAnswers({});
    setFormError(null);
    setMissingIds([]);
    setResetModalClosing(true);
  };

  const cancelReset = () => setResetModalClosing(true);

  const handleModalCloseFinished = () => {
    setResetModalOpen(false);
    setResetModalClosing(false);
  };

  return {
    answers,
    total,
    formError,
    resetModalOpen,
    resetModalClosing,
    missingIds,
    handleChange,
    handleSubmit,
    handleResetClick,
    confirmReset,
    cancelReset,
    handleModalCloseFinished,
    setFormError,
  };
}
