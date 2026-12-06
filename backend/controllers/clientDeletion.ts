import prisma from "../prisma/client";
import { findClientByEmail } from "./clientsRepository";
import { CLIENT_NOT_FOUND, isPrismaError, NotFoundError } from "../utils/httpErrors";

export const deleteClientByEmail = async (email: string) => {
  const client = await findClientByEmail(email);
  if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);

  try {
    return await prisma.client.delete({ where: { id: client.id } });
  } catch (error) {
    if (isPrismaError(error, "P2025")) throw new NotFoundError(CLIENT_NOT_FOUND);
    throw error;
  }
};
