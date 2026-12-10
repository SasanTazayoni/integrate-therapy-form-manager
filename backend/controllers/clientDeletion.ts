import prisma from "../prisma/client";
import { AuditEventType } from "../generated/prisma/client";
import { findClientByEmail } from "./clientsRepository";
import { recordAudit } from "../utils/audit";
import { CLIENT_NOT_FOUND, isPrismaError, NotFoundError } from "../utils/httpErrors";

export const deleteClientByEmail = async (email: string) => {
  const client = await findClientByEmail(email);
  if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);

  try {
    return await prisma.$transaction(async (tx) => {
      const deleted = await tx.client.delete({ where: { id: client.id } });
      await recordAudit(tx, [{ event: AuditEventType.client_deleted, deleted_client_id: deleted.id }]);
      return deleted;
    });
  } catch (error) {
    if (isPrismaError(error, "P2025")) throw new NotFoundError(CLIENT_NOT_FOUND);
    throw error;
  }
};
