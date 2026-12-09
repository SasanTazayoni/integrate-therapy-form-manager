import type { Answers, SubmitAnswers } from "../api/formsFrontend";

export type SubmitFormParams = {
  token?: string;
  answers: Answers;
  submitFn: SubmitAnswers;
  setFormError: (message: string) => void;
  setShowInvalidTokenModal: (show: boolean) => void;
  navigate: (path: string) => void;
};

export const submitFormWithToken = async ({
  token,
  answers,
  submitFn,
  setFormError,
  setShowInvalidTokenModal,
  navigate,
}: SubmitFormParams) => {
  if (!token) {
    setFormError("Token missing");
    return;
  }

  setFormError("");

  const result = await submitFn({ token, answers });

  if (result.ok) {
    navigate("/submitted");
  } else if (result.code === "INVALID_TOKEN") {
    setShowInvalidTokenModal(true);
  } else {
    setFormError(result.error);
  }
};
