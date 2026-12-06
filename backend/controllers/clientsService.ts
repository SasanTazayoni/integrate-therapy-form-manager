import { Client, ClientStatus } from "../generated/prisma/client";
import {
  findClientByEmail,
  getFormsByClientId,
  createNewClient,
  type FormWithResults,
} from "./clientsRepository";
import { FORM_TYPES, FormType } from "../data/formTypes";
import { YSQ_SCHEMAS } from "../data/ysqSchemaCodes";
import { normalizeEmail } from "../utils/normalizeEmail";
import { getLatestForm } from "../utils/formHelpers";
import { isFormTokenUsable } from "../utils/formUtils";
import getBecksScoreCategory from "../utils/becksScoreUtils";
import getBurnsScoreCategory from "../utils/burnsScoreUtils";
import { getScoreCategory } from "../utils/YSQScoreUtils";
import { SchemaType } from "../data/YSQBoundariesBackend";
import { classifyScore } from "../utils/SMIScoreUtilsBackend";
import { smiBoundaries } from "../data/SMIBoundariesBackend";

export type FormProgress = {
  activeToken: boolean;
  submitted: boolean;
  submittedAt?: Date | null;
  tokenSentAt?: Date | null;
  tokenExpiresAt?: Date | null;
  revokedAt?: Date | null;
};

const labelled = (value: number, label: string) => `${value}-${label}`;

const latestResult = <K extends "bdiResult" | "baiResult" | "ysqResult" | "smiResult">(
  forms: FormWithResults[],
  key: K
) => {
  const form = getLatestForm(forms, (f) => f[key] !== null);
  return form ? { form, result: form[key]! } : undefined;
};

export type Scores = {
  bdi: { bdi_score: string; submitted_at: string | null } | null;
  bai: { bai_score: string; submitted_at: string | null } | null;
  ysq: Record<string, string | null>;
  ysq456: Record<string, string | null>;
  smi: Record<string, string | null> & { submitted_at?: string | null };
};

export const getClientFormsStatus = async (
  emailRaw: string | undefined
): Promise<{
  clientExists: boolean;
  clientName?: string | null;
  clientDob?: string | null;
  clientStatus?: string;
  inactivatedAt?: string | null;
  inactive?: boolean;
  formsStatus?: Record<FormType, FormProgress>;
  formsCompleted?: number;
  scores?: Scores;
  error?: string;
}> => {
  if (!emailRaw) return { clientExists: false, error: "Email is required" };
  const email = normalizeEmail(emailRaw);
  const client = await findClientByEmail(email);
  if (!client) return { clientExists: false, error: "Client not found" };

  const forms = await getFormsByClientId(client.id);

  const bdi = latestResult(forms, "bdiResult");
  const bai = latestResult(forms, "baiResult");
  const ysq = latestResult(forms, "ysqResult");
  const smi = latestResult(forms, "smiResult");

  const ysqScores: Record<string, string | null> = {};
  const ysq456Scores: Record<string, string | null> = {};
  if (ysq) {
    for (const code of YSQ_SCHEMAS) {
      const schema = code.toUpperCase() as SchemaType;
      const raw = ysq.result[`ysq_${code}_score`];
      const score456 = ysq.result[`ysq_${code}_456`];
      ysqScores[`ysq_${code}_score`] = String(raw);
      ysq456Scores[`ysq_${code}_456`] = labelled(score456, getScoreCategory(schema, score456));
    }
  }

  const smiScores: Record<string, string | null> = {};
  if (smi) {
    for (const [key, boundaries] of Object.entries(smiBoundaries)) {
      const value = smi.result[key as keyof typeof smi.result] as number;
      smiScores[key] = labelled(value, classifyScore(value, boundaries));
    }
  }

  const formsStatus = {} as Record<FormType, FormProgress>;
  const now = new Date();

  for (const type of FORM_TYPES) {
    const mostRecent = forms
      .filter((f) => f.form_type === type)
      .sort((a, b) => b.token_sent_at.getTime() - a.token_sent_at.getTime())[0];

    const everSubmitted =
      type === "SMI"
        ? forms.some((f) => f.form_type === "SMI" && f.submitted_at !== null)
        : !!mostRecent?.submitted_at;

    formsStatus[type] = mostRecent
      ? {
          activeToken: isFormTokenUsable(mostRecent, now),
          submitted: everSubmitted,
          submittedAt: mostRecent.submitted_at,
          tokenSentAt: mostRecent.token_sent_at,
          tokenExpiresAt: mostRecent.token_expires_at,
          revokedAt: mostRecent.revoked_at,
        }
      : { activeToken: false, submitted: false, revokedAt: null };
  }

  const formsCompleted = FORM_TYPES.reduce(
    (count, type) => (formsStatus[type].submitted ? count + 1 : count),
    0
  );

  const inactive = client.status !== ClientStatus.active;

  return {
    clientExists: true,
    clientName: client.name ?? null,
    clientDob: client.dob ? client.dob.toISOString() : null,
    clientStatus: client.status,
    inactivatedAt: client.inactivated_at?.toISOString() ?? null,
    inactive,
    formsStatus,
    formsCompleted,
    scores: {
      bdi: bdi
        ? {
            bdi_score: labelled(bdi.result.bdi_score, getBecksScoreCategory(bdi.result.bdi_score)),
            submitted_at: bdi.form.submitted_at?.toISOString() ?? null,
          }
        : null,
      bai: bai
        ? {
            bai_score: labelled(bai.result.bai_score, getBurnsScoreCategory(bai.result.bai_score)),
            submitted_at: bai.form.submitted_at?.toISOString() ?? null,
          }
        : null,
      smi: {
        ...smiScores,
        submitted_at: smi?.form.submitted_at?.toISOString() ?? null,
      },
      ysq: ysqScores,
      ysq456: ysq456Scores,
    },
  };
};

export const createClient = async (data: {
  email?: string;
  name?: string | null;
  dob?: string | Date | null;
}): Promise<{ client?: Client; error?: string }> => {
  if (!data.email) return { error: "Email is required" };

  try {
    const client = await createNewClient({
      email: normalizeEmail(data.email),
      name: data.name ?? null,
      dob: data.dob ? new Date(data.dob) : null,
    });
    return { client };
  } catch (error) {
    console.error("Error creating client:", error);
    return { error: "Failed to create client" };
  }
};
