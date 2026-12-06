import prisma from "../prisma/client";
import {
  AuditEventType,
  ClientStatus,
  FormStatus,
  type Client,
} from "../generated/prisma/client";
import { recordAudit } from "../utils/audit";
import { normalizeEmail } from "../utils/normalizeEmail";
import { CLIENT_NOT_FOUND, isPrismaError, NotFoundError } from "../utils/httpErrors";

const notFoundIfMissing = (error: unknown): never => {
  if (isPrismaError(error, "P2025")) throw new NotFoundError(CLIENT_NOT_FOUND);
  throw error;
};

export async function deactivateClient(email: string): Promise<Client> {
  const now = new Date();

  return prisma
    .$transaction(async (tx) => {
      const updatedClient = await tx.client.update({
        where: { email: normalizeEmail(email) },
        data: {
          status: ClientStatus.inactive,
          inactivated_at: now,
        },
      });

      const revokedForms = await tx.form.updateManyAndReturn({
        where: { client_id: updatedClient.id, status: FormStatus.pending },
        data: { status: FormStatus.revoked, revoked_at: now },
        select: { id: true, form_type: true },
      });

      await recordAudit(tx, [
        { event: AuditEventType.client_deactivated, client_id: updatedClient.id },
        ...revokedForms.map((form) => ({
          event: AuditEventType.form_revoked_on_deactivation,
          client_id: updatedClient.id,
          form_id: form.id,
          form_type: form.form_type,
        })),
      ]);

      return updatedClient;
    })
    .catch(notFoundIfMissing);
}

export async function activateClient(email: string): Promise<Client> {
  return prisma
    .$transaction(async (tx) => {
      const updatedClient = await tx.client.update({
        where: { email: normalizeEmail(email) },
        data: {
          status: ClientStatus.active,
          inactivated_at: null,
        },
      });
      await recordAudit(tx, [{ event: AuditEventType.client_activated, client_id: updatedClient.id }]);
      return updatedClient;
    })
    .catch(notFoundIfMissing);
}
