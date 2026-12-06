export type QuestionnaireFormState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "valid" };

export type QuestionnaireFormAction =
  | { type: "INVALID"; payload: string }
  | { type: "VALID" };

export function questionnaireFormReducer(
  state: QuestionnaireFormState,
  action: QuestionnaireFormAction
): QuestionnaireFormState {
  switch (action.type) {
    case "INVALID":
      return { status: "error", message: action.payload };
    case "VALID":
      return { status: "valid" };
    default:
      return state;
  }
}
