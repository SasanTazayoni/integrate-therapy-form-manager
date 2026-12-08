export type QuestionnaireFormState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "valid" };

export type QuestionnaireFormAction =
  | { type: "INVALID" }
  | { type: "VALID" };

export function questionnaireFormReducer(
  state: QuestionnaireFormState,
  action: QuestionnaireFormAction
): QuestionnaireFormState {
  switch (action.type) {
    case "INVALID":
      return { status: "error" };
    case "VALID":
      return { status: "valid" };
    default:
      return state;
  }
}
