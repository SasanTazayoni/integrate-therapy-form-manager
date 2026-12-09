import api from "./api";
import { request, type ApiResult } from "./request";
import type { FormType } from "../../backend/data/formTypes";
import type {
  MessageResponse,
  RevokeFormResponse,
  SmiHistoryResponse,
  ValidateTokenResponse,
} from "../../backend/data/apiTypes";

export type Answers = Record<string | number, number>;

export const sendFormToken = (email: string, formType: FormType) =>
  request(
    () => api.post<MessageResponse>(`/forms/send-token/${formType}`, { email }),
    "Network error while sending form token."
  );

export const sendMultipleFormTokens = (email: string) =>
  request(
    () => api.post<MessageResponse>("/forms/send-multiple", { email }),
    "Network error while sending multiple form tokens."
  );

export const validateFormToken = (token: string) =>
  request(
    () => api.get<ValidateTokenResponse>("/forms/validate-token", { params: { token } }),
    "Unknown error validating token"
  );

export const revokeFormToken = (email: string, formType: FormType) =>
  request(
    () => api.post<RevokeFormResponse>(`/forms/revoke-token/${formType}`, { email }),
    "Network error while revoking form token."
  );

export type SubmitAnswers = (payload: { token: string; answers: Answers }) => Promise<ApiResult<MessageResponse>>;

const submitAnswers =
  (path: string): SubmitAnswers =>
  ({ token, answers }) =>
    request(() => api.post<MessageResponse>(path, { token, answers }), "Network error while submitting form.");

export const submitBecksForm = submitAnswers("/forms/submit/becks");
export const submitBurnsForm = submitAnswers("/forms/submit/burns");
export const submitYSQForm = submitAnswers("/forms/submit/ysq");
export const submitSMIForm = submitAnswers("/forms/submit/smi");

export const updateClientInfo = (details: { token: string; name: string; dob: string }) =>
  request(
    () => api.post<MessageResponse>("/forms/update-client-info", details),
    "Unknown error updating client info"
  );

export const fetchAllSmiForms = (email: string) =>
  request(
    () => api.get<SmiHistoryResponse>("/forms/smi/all", { params: { email } }),
    "Network error while fetching SMI forms."
  );
