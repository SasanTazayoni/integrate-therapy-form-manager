import prisma from "../prisma/client";
import { AuditEventType, Client } from "../generated/prisma/client";
import { recordAudit } from "../utils/audit";
import { FORM_TYPES, type FormType } from "../data/formTypes";
import { normalizeEmail } from "../utils/normalizeEmail";
import { recordFromKeys } from "../utils/recordFromKeys";

export const findClientByEmail = async (
  email: string
): Promise<Client | null> => {
  return prisma.client.findUnique({
    where: { email: normalizeEmail(email) },
  });
};

const FORM_STATUS_FIELDS = {
  status: true,
  submitted_at: true,
  token_sent_at: true,
  token_expires_at: true,
  revoked_at: true,
} as const;

const WITH_SUBMITTED_AT = { form: { select: { submitted_at: true } } } as const;
const NEWEST_SUBMISSION_FIRST = { form: { submitted_at: "desc" } } as const;
const RESULT_KEYS = { form_id: true, form_type: true } as const;

const latestFormOfType = (client_id: string, form_type: FormType) =>
  prisma.form.findFirst({
    where: { client_id, form_type },
    orderBy: { token_sent_at: "desc" },
    select: FORM_STATUS_FIELDS,
  });

export const getClientDashboardData = async (client_id: string) => {
  const ofClient = { form: { client_id } };

  const [latestForms, bdi, bai, ysq, smi] = await Promise.all([
    Promise.all(FORM_TYPES.map((type) => latestFormOfType(client_id, type))),
    prisma.bdiResult.findFirst({
      where: ofClient,
      orderBy: NEWEST_SUBMISSION_FIRST,
      select: { bdi_score: true, ...WITH_SUBMITTED_AT },
    }),
    prisma.baiResult.findFirst({
      where: ofClient,
      orderBy: NEWEST_SUBMISSION_FIRST,
      select: { bai_score: true, ...WITH_SUBMITTED_AT },
    }),
    prisma.ysqResult.findFirst({
      where: ofClient,
      orderBy: NEWEST_SUBMISSION_FIRST,
      omit: RESULT_KEYS,
      include: WITH_SUBMITTED_AT,
    }),
    prisma.smiResult.findFirst({
      where: ofClient,
      orderBy: NEWEST_SUBMISSION_FIRST,
      omit: RESULT_KEYS,
      include: WITH_SUBMITTED_AT,
    }),
  ]);

  return {
    latestForms: recordFromKeys(FORM_TYPES, (_type, index) => latestForms[index] ?? null),
    latestResults: { bdi, bai, ysq, smi },
  };
};

export type LatestForm = NonNullable<Awaited<ReturnType<typeof latestFormOfType>>>;
export type ClientDashboardData = Awaited<ReturnType<typeof getClientDashboardData>>;

export const createNewClient = async (data: {
  email: string;
  name?: string | null;
  dob?: Date | null;
}): Promise<Client> => {
  return prisma.$transaction(async (tx) => {
    const client = await tx.client.create({ data });
    await recordAudit(tx, [{ event: AuditEventType.client_created, client_id: client.id }]);
    return client;
  });
};
