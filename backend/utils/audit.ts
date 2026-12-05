import type { AuditEventType, FormType, Prisma } from "@prisma/client";

export type AuditEntry = {
  event: AuditEventType;
  clientId?: string | null;
  formId?: string | null;
  formType?: FormType | null;
};

type AuditWriter = Pick<Prisma.TransactionClient, "auditEvent">;

export async function recordAudit(db: AuditWriter, entries: AuditEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await db.auditEvent.createMany({
    data: entries.map((entry) => ({
      event: entry.event,
      client_id: entry.clientId ?? null,
      form_id: entry.formId ?? null,
      form_type: entry.formType ?? null,
    })),
  });
}
