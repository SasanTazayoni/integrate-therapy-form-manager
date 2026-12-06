import prisma from "../prisma/client";
import {
  AuditEventType,
  ClientStatus,
  FormStatus,
  type Client as PrismaClientType,
} from "../generated/prisma/client";
import { recordAudit } from "../utils/audit";
import { normalizeEmail } from "../utils/normalizeEmail";

export type DeactivateClientResult =
  | { ok: true; data: PrismaClientType }
  | { ok: false; data: { error: string } };

export async function deactivateClient(
  email: string
): Promise<DeactivateClientResult> {
  try {
    const now = new Date();

    const client = await prisma.$transaction(async (tx) => {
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
    });

    return { ok: true, data: client };
  } catch (error) {
    console.error("Error deactivating client:", error);
    return { ok: false, data: { error: "Failed to deactivate client" } };
  }
}

export type ActivateClientResult =
  | { ok: true; data: PrismaClientType }
  | { ok: false; data: { error: string } };

export async function activateClient(
  email: string
): Promise<ActivateClientResult> {
  try {
    const client = await prisma.$transaction(async (tx) => {
      const updatedClient = await tx.client.update({
        where: { email: normalizeEmail(email) },
        data: {
          status: ClientStatus.active,
          inactivated_at: null,
        },
      });
      await recordAudit(tx, [{ event: AuditEventType.client_activated, client_id: updatedClient.id }]);
      return updatedClient;
    });

    return { ok: true, data: client };
  } catch (error) {
    console.error("Error activating client:", error);
    return { ok: false, data: { error: "Failed to activate client" } };
  }
}
