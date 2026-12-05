import prisma from "../prisma/client";
import { Client } from "@prisma/client";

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
  return prisma.client.create({ data });
};
