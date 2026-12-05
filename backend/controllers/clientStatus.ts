import prisma from "../prisma/client";
import type { Client as PrismaClientType } from "@prisma/client";
import { CLIENT_STATUS } from "../data/clientStatus";

export type DeactivateClientResult =
  | { ok: true; data: PrismaClientType }
  | { ok: false; data: { error: string } };

export async function deactivateClient(
  email: string
): Promise<DeactivateClientResult> {
  try {
    const now = new Date();
    const deleteInactiveDate = new Date(now);
    deleteInactiveDate.setFullYear(deleteInactiveDate.getFullYear() + 1);

    // Deactivate the client and revoke their outstanding form links together,
    // so an inactive client can never be left with a working link.
    const client = await prisma.$transaction(async (tx) => {
      const updatedClient = await tx.client.update({
        where: { email },
        data: {
          status: CLIENT_STATUS.INACTIVE,
          inactivated_at: now,
          delete_inactive: deleteInactiveDate,
        },
      });

      await tx.form.updateMany({
        where: { clientId: updatedClient.id, is_active: true },
        data: { is_active: false, revoked_at: now },
      });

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
    const client = await prisma.client.update({
      where: { email },
      data: {
        status: CLIENT_STATUS.ACTIVE,
        inactivated_at: null,
        delete_inactive: null,
      },
    });

    return { ok: true, data: client };
  } catch (error) {
    console.error("Error activating client:", error);
    return { ok: false, data: { error: "Failed to activate client" } };
  }
}
