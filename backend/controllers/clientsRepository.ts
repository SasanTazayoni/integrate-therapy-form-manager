import prisma from "../prisma/client";
import { AuditEventType, Client } from "@prisma/client";
import { recordAudit } from "../utils/audit";

export const findClientByEmail = async (
  email: string
): Promise<Client | null> => {
  return prisma.client.findUnique({
    where: { email },
  });
};

export const getFormsByClientId = async (clientId: string) => {
  return prisma.form.findMany({
    where: { clientId },
    include: { bdiResult: true, baiResult: true, ysqResult: true, smiResult: true },
  });
};

export type FormWithResults = Awaited<ReturnType<typeof getFormsByClientId>>[number];

export const createNewClient = async (data: {
  email: string;
  name?: string | null;
  dob?: Date | null;
}): Promise<Client> => {
  return prisma.$transaction(async (tx) => {
    const client = await tx.client.create({ data });
    await recordAudit(tx, [{ event: AuditEventType.client_created, clientId: client.id }]);
    return client;
  });
};
