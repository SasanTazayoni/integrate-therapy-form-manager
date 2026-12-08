import { Client, ClientStatus } from "../generated/prisma/client";
import { findClientByEmail, getClientDashboardData, createNewClient } from "./clientsRepository";
import { FORM_TYPES, FormType } from "../data/formTypes";
import { YSQ_SCHEMAS } from "../data/ysqSchemaCodes";
import { normalizeEmail } from "../utils/normalizeEmail";
import { isFormTokenUsable } from "../utils/formUtils";
import getBecksScoreCategory from "../utils/becksScoreUtils";
import getBurnsScoreCategory from "../utils/burnsScoreUtils";
import { getScoreCategory } from "../utils/YSQScoreUtils";
import { classifyScore } from "../utils/classifyScore";
import { SMI_BOUNDARIES, SMI_SCORE_KEYS } from "../data/smiModes";
import { INVALID_DOB, parseDateOfBirth } from "../utils/dates";
import {
  BadRequestError,
  CLIENT_NOT_FOUND,
  ConflictError,
  isPrismaError,
  NotFoundError,
} from "../utils/httpErrors";

export type FormProgress = {
  activeToken: boolean;
  submitted: boolean;
  submittedAt?: Date | null;
  tokenSentAt?: Date | null;
  tokenExpiresAt?: Date | null;
  revokedAt?: Date | null;
};

const labelled = (value: number, label: string) => `${value}-${label}`;

export type Scores = {
  bdi: { bdi_score: string; submitted_at: string | null } | null;
  bai: { bai_score: string; submitted_at: string | null } | null;
  ysq: Record<string, string | null>;
  ysq456: Record<string, string | null>;
  smi: Record<string, string | null> & { submitted_at?: string | null };
};

export type ClientFormsStatus = {
  clientExists: true;
  clientName: string | null;
  clientDob: string | null;
  clientStatus: string;
  inactivatedAt: string | null;
  inactive: boolean;
  formsStatus: Record<FormType, FormProgress>;
  formsCompleted: number;
  scores: Scores;
};

export const getClientFormsStatus = async (
  emailRaw: string | undefined
): Promise<ClientFormsStatus> => {
  if (!emailRaw) throw new BadRequestError("Email is required");
  const client = await findClientByEmail(emailRaw);
  if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);

  const { latestForms, latestResults } = await getClientDashboardData(client.id);
  const { bdi, bai, ysq, smi } = latestResults;

  const ysqScores: Record<string, string | null> = {};
  const ysq456Scores: Record<string, string | null> = {};
  if (ysq) {
    for (const code of YSQ_SCHEMAS) {
      const rawScore = ysq[`ysq_${code}_score`];
      const score456 = ysq[`ysq_${code}_456`];
      ysqScores[`ysq_${code}_score`] = String(rawScore);
      ysq456Scores[`ysq_${code}_456`] = labelled(score456, getScoreCategory(code, score456));
    }
  }

  const smiScores: Record<string, string | null> = {};
  if (smi) {
    for (const key of SMI_SCORE_KEYS) {
      smiScores[key] = labelled(smi[key], classifyScore(smi[key], SMI_BOUNDARIES[key]));
    }
  }

  const now = new Date();

  const progressOf = (type: FormType): FormProgress => {
    const mostRecent = latestForms[type];
    if (!mostRecent) return { activeToken: false, submitted: false, revokedAt: null };
    return {
      activeToken: isFormTokenUsable(mostRecent, now),
      submitted: type === "SMI" ? smi !== null : !!mostRecent.submitted_at,
      submittedAt: mostRecent.submitted_at,
      tokenSentAt: mostRecent.token_sent_at,
      tokenExpiresAt: mostRecent.token_expires_at,
      revokedAt: mostRecent.revoked_at,
    };
  };

  const formsStatus: Record<FormType, FormProgress> = {
    YSQ: progressOf("YSQ"),
    SMI: progressOf("SMI"),
    BECKS: progressOf("BECKS"),
    BURNS: progressOf("BURNS"),
  };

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
            bdi_score: labelled(bdi.bdi_score, getBecksScoreCategory(bdi.bdi_score)),
            submitted_at: bdi.form.submitted_at?.toISOString() ?? null,
          }
        : null,
      bai: bai
        ? {
            bai_score: labelled(bai.bai_score, getBurnsScoreCategory(bai.bai_score)),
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

export const DUPLICATE_CLIENT = "A client with this email already exists";

export const createClient = async (data: {
  email?: string;
  name?: string | null;
  dob?: unknown;
}): Promise<Client> => {
  if (!data.email) throw new BadRequestError("Email is required");

  const dob = data.dob ? parseDateOfBirth(data.dob) : null;
  if (data.dob && !dob) throw new BadRequestError(INVALID_DOB);

  try {
    return await createNewClient({
      email: normalizeEmail(data.email),
      name: data.name ?? null,
      dob,
    });
  } catch (error) {
    if (isPrismaError(error, "P2002")) throw new ConflictError(DUPLICATE_CLIENT);
    throw error;
  }
};
