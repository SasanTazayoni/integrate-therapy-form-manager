import type { FormType } from "./formTypes";
import type { SmiScoreKey } from "./smiModes";
import type { YSQSchemaCode } from "./ysqSchemaCodes";

export type ApiErrorCode =
  | "INVALID_TOKEN"
  | "MISSING_FIELDS"
  | "INVALID_ANSWERS"
  | "SUBMIT_ERROR"
  | "DETAILS_ALREADY_SAVED";

export type ApiError = {
  error: string;
  code?: ApiErrorCode;
  retryAfter?: number;
};

export type MessageResponse = { message: string };

export type LabelledScore = { score: number; label: string };

export type FormProgress = {
  activeToken: boolean;
  submitted: boolean;
  submittedAt: string | null;
  tokenSentAt: string | null;
  tokenExpiresAt: string | null;
  revokedAt: string | null;
};

export type SmiSubmission = {
  submittedAt: string | null;
  scores: Record<SmiScoreKey, LabelledScore>;
};

export type YsqScores = {
  submittedAt: string | null;
  raw: Record<YSQSchemaCode, number>;
  score456: Record<YSQSchemaCode, LabelledScore>;
};

export type ClientScores = {
  bdi: (LabelledScore & { submittedAt: string | null }) | null;
  bai: (LabelledScore & { submittedAt: string | null }) | null;
  ysq: YsqScores | null;
  smi: SmiSubmission | null;
};

export type ClientFormsStatus = {
  clientName: string | null;
  clientDob: string | null;
  inactive: boolean;
  forms: Record<FormType, FormProgress>;
  formsCompleted: number;
  scores: ClientScores;
};

export type RevokeFormResponse = MessageResponse & { revokedAt: string };

export type ValidateTokenResponse = {
  questionnaire: FormType;
  client: { name: string | null; dob: string | null };
};

export type SmiHistoryResponse = {
  clientName: string | null;
  smiForms: (SmiSubmission & { id: string })[];
};

export type LoginResponse = { token: string };
