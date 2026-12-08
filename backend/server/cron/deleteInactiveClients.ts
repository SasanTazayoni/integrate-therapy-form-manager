import { ClientStatus } from "../../generated/prisma/client";
import prisma from "../../prisma/client";

export const RETENTION_YEARS = 1;

export function retentionCutoff(now = new Date()): Date {
  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - RETENTION_YEARS);
  return cutoff;
}

export async function deleteInactiveClientsOlderThanOneYear(now = new Date()): Promise<number> {
  try {
    const { count } = await prisma.client.deleteMany({
      where: { status: ClientStatus.inactive, inactivated_at: { lte: retentionCutoff(now) } },
    });

    console.log(`[cleanup] Deleted ${count} inactive client(s)`);
    return count;
  } catch (error) {
    console.error("[cleanup] Failed to delete inactive clients:", error);
    return 0;
  }
}
