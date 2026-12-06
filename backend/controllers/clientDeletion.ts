import { AuditEventType } from "@prisma/client";
import prisma from "../prisma/client";
import { recordAudit } from "../utils/audit";

export const deleteClientByEmail = async (email: string) => {
  try {
    return await prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({ where: { email } });
      if (!client) {
        throw new Error("Client not found");
      }

      const deletedClient = await tx.client.delete({ where: { id: client.id } });
      await recordAudit(tx, [{ event: AuditEventType.client_deleted, client_id: client.id }]);
      return deletedClient;
    });
  } catch (error) {
    console.error("deleteClientByEmail failed:", error);
    throw new Error("Failed to delete client and forms", { cause: error });
  }
};
