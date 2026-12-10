import type { AuditEventType, FormType, Prisma } from "../generated/prisma/client";

export type AuditEntry = {
  event: AuditEventType;
  client_id?: string | null;
  form_id?: string | null;
  form_type?: FormType | null;
  deleted_client_id?: string | null;
};

type AuditWriter = Pick<Prisma.TransactionClient, "auditEvent">;

export async function recordAudit(writer: AuditWriter, entries: AuditEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await writer.auditEvent.createMany({
    data: entries.map((entry) => ({
      event: entry.event,
      client_id: entry.client_id ?? null,
      form_id: entry.form_id ?? null,
      form_type: entry.form_type ?? null,
      ...(entry.deleted_client_id ? { deleted_client_id: entry.deleted_client_id } : {}),
    })),
  });
}
