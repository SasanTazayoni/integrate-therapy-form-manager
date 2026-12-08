import type { Answers, SubmitAnswersResult } from "../api/formsFrontend";

export type SubmitPayload = {
  token: string;
  answers: Answers;
};

export type SubmitFormParams = {
  token?: string;
  answers: Answers;
  submitFn: (payload: SubmitPayload) => Promise<SubmitAnswersResult>;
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

  const { ok, error, code } = await submitFn({ token, answers });

  if (!ok) {
    if (code === "INVALID_TOKEN") {
      setShowInvalidTokenModal(true);
      return;
    }

    setFormError(error ?? "Failed to submit the form.");
    return;
  }

  navigate("/submitted");
};
