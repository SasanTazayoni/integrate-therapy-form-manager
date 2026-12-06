import { AuditEventType, ClientStatus } from "@prisma/client";
import prisma from "../../prisma/client";
import { recordAudit } from "../../utils/audit";

export const RETENTION_YEARS = 1;

export function retentionCutoff(now = new Date()): Date {
  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);
  return cutoff;
}

export async function deleteInactiveClientsOlderThanOneYear(now = new Date()): Promise<number> {
  try {
    const expired = { status: ClientStatus.inactive, inactivated_at: { lte: retentionCutoff(now) } };

    const deleted = await prisma.$transaction(async (tx) => {
      const clients = await tx.client.findMany({ where: expired, select: { id: true } });
      if (clients.length === 0) return 0;

      const ids = clients.map((client) => client.id);
      await tx.client.deleteMany({ where: { ...expired, id: { in: ids } } });

      const kept = new Set(
        (await tx.client.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((c) => c.id)
      );
      const deletedIds = ids.filter((id) => !kept.has(id));

      await recordAudit(
        tx,
        deletedIds.map((client_id) => ({ event: AuditEventType.client_auto_deleted, client_id }))
      );
      return deletedIds.length;
    });

    console.log(`[cleanup] Deleted ${deleted} inactive client(s)`);
    return deleted;
  } catch (err) {
    console.error("[cleanup] Failed to delete inactive clients:", err);
    return 0;
  }
}
