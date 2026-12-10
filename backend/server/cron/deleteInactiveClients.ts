import { AuditEventType, ClientStatus } from "../../generated/prisma/client";
import prisma from "../../prisma/client";
import { recordAudit } from "../../utils/audit";

export const RETENTION_YEARS = 1;

export function retentionCutoff(now = new Date()): Date {
  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);
  return cutoff;
}

export async function deleteInactiveClientsOlderThanOneYear(now = new Date()): Promise<number> {
  const dueForDeletion = { status: ClientStatus.inactive, inactivated_at: { lte: retentionCutoff(now) } };

  const count = await prisma.$transaction(async (tx) => {
    const due = await tx.client.findMany({ where: dueForDeletion, select: { id: true } });
    if (due.length === 0) return 0;

    const ids = due.map(({ id }) => id);
    const { count } = await tx.client.deleteMany({ where: { ...dueForDeletion, id: { in: ids } } });
    if (count !== ids.length) throw new Error("A client changed during the clean-up; it will be retried next run");

    await recordAudit(
      tx,
      ids.map((id) => ({ event: AuditEventType.client_deleted_after_retention, deleted_client_id: id }))
    );
    return count;
  });

  console.log(`[cleanup] Deleted ${count} inactive client(s)`);
  return count;
}
