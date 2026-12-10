import { Client, ClientStatus } from "../generated/prisma/client";
import { findClientByEmail, getClientDashboardData, createNewClient, type LatestForm } from "./clientsRepository";
import { FORM_TYPES, FormType, isRepeatable } from "../data/formTypes";
import type { ClientFormsStatus, FormProgress } from "../data/apiTypes";
import { optionalName, requireEmail } from "../utils/clientInput";
import { isFormTokenUsable } from "../utils/formUtils";
import getBecksScoreCategory from "../utils/becksScoreUtils";
import getBurnsScoreCategory from "../utils/burnsScoreUtils";
import { labelSmiScores, labelYsq456Scores, ysqRawScores } from "../utils/labelScores";
import { INVALID_DOB, parseDateOfBirth } from "../utils/dates";
import {
  BadRequestError,
  CLIENT_NOT_FOUND,
  ConflictError,
  isPrismaError,
  NotFoundError,
} from "../utils/httpErrors";

const isoOrNull = (date: Date | null | undefined) => date?.toISOString() ?? null;

const NOT_SENT: FormProgress = {
  activeToken: false,
  submitted: false,
  submittedAt: null,
  tokenSentAt: null,
  tokenExpiresAt: null,
  revokedAt: null,
};

export const getClientFormsStatus = async (emailInput: unknown): Promise<ClientFormsStatus> => {
  const client = await findClientByEmail(requireEmail(emailInput));
  if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);

  const { latestForms, latestResults } = await getClientDashboardData(client.id);
  const { bdi, bai, ysq, smi } = latestResults;
  const latestResultOf: Record<FormType, unknown> = { BECKS: bdi, BURNS: bai, YSQ: ysq, SMI: smi };
  const now = new Date();

  const progressOf = (type: FormType, mostRecent: LatestForm | null): FormProgress => {
    if (!mostRecent) return NOT_SENT;
    return {
      activeToken: isFormTokenUsable(mostRecent, now),
      submitted: isRepeatable(type) ? latestResultOf[type] !== null : !!mostRecent.submitted_at,
      submittedAt: isoOrNull(mostRecent.submitted_at),
      tokenSentAt: isoOrNull(mostRecent.token_sent_at),
      tokenExpiresAt: isoOrNull(mostRecent.token_expires_at),
      revokedAt: isoOrNull(mostRecent.revoked_at),
    };
  };

  const forms: Record<FormType, FormProgress> = {
    YSQ: progressOf("YSQ", latestForms.YSQ),
    SMI: progressOf("SMI", latestForms.SMI),
    BECKS: progressOf("BECKS", latestForms.BECKS),
    BURNS: progressOf("BURNS", latestForms.BURNS),
  };

  const formsCompleted = FORM_TYPES.reduce(
    (count, type) => (forms[type].submitted ? count + 1 : count),
    0
  );

  return {
    clientName: client.name ?? null,
    clientDob: isoOrNull(client.dob),
    inactive: client.status !== ClientStatus.active,
    forms,
    formsCompleted,
    scores: {
      bdi: bdi && {
        score: bdi.bdi_score,
        label: getBecksScoreCategory(bdi.bdi_score),
        submittedAt: isoOrNull(bdi.form.submitted_at),
      },
      bai: bai && {
        score: bai.bai_score,
        label: getBurnsScoreCategory(bai.bai_score),
        submittedAt: isoOrNull(bai.form.submitted_at),
      },
      ysq: ysq && {
        submittedAt: isoOrNull(ysq.form.submitted_at),
        raw: ysqRawScores(ysq),
        score456: labelYsq456Scores(ysq),
      },
      smi: smi && {
        submittedAt: isoOrNull(smi.form.submitted_at),
        scores: labelSmiScores(smi),
      },
    },
  };
};

export const DUPLICATE_CLIENT = "A client with this email already exists";

export const createClient = async (data: {
  email?: unknown;
  name?: unknown;
  dob?: unknown;
}): Promise<Client> => {
  const email = requireEmail(data.email);
  const name = optionalName(data.name);

  const dob = data.dob ? parseDateOfBirth(data.dob) : null;
  if (data.dob && !dob) throw new BadRequestError(INVALID_DOB);

  try {
    return await createNewClient({
      email,
      name,
      dob,
    });
  } catch (error) {
    if (isPrismaError(error, "P2002")) throw new ConflictError(DUPLICATE_CLIENT);
    throw error;
  }
};
