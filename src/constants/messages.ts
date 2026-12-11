export const FORM_UNAVAILABLE_MESSAGE =
  "This form is not available. Please contact your therapist to receive a new form.";
export const CLIENT_NOT_IN_DATABASE_MESSAGE = "No data for this email - add to database?";
export const unansweredQuestionsMessage = (count: number) =>
  count === 1 ? "1 question still needs an answer" : `${count} questions still need an answer`;
export const EMPTY_EMAIL_MESSAGE = "Input cannot be empty";
export const INVALID_EMAIL_MESSAGE = "This email is not valid";
export const NO_CONFIRMED_EMAIL_MESSAGE = "No confirmed email found!";
export const EMPTY_CLIENT_DETAILS_MESSAGE = "Inputs cannot be empty";
export const MISSING_NAME_MESSAGE = "Please enter your full name";
export const MISSING_DOB_MESSAGE = "Please enter your date of birth";
export const SUBMITTING_MESSAGE = "Submitting your answers… this can take up to a minute.";
export const NO_CLIENT_SELECTED_MESSAGE =
  "No client is selected. Search for a client on the dashboard to see their summary sheet.";
export const CLEAR_ANSWER_HINT = "To clear an answer, select it again.";
export const STATUS_REFRESH_FAILED_MESSAGE =
  "Done, but the latest status could not be loaded. Search for the client again to see it.";
export const DETAILS_ALREADY_SAVED_NOTICE = "Your details were already saved.";
