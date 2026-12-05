import prisma from "../prisma/client";
import { ClientStatus, FormStatus, type Client as PrismaClientType } from "@prisma/client";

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
        where: { email },
        data: {
          status: ClientStatus.inactive,
          inactivated_at: now,
        },
      });

      await tx.form.updateMany({
        where: { clientId: updatedClient.id, status: FormStatus.pending },
        data: { status: FormStatus.revoked, revoked_at: now },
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
        status: ClientStatus.active,
        inactivated_at: null,
      },
    });

    return { ok: true, data: client };
  } catch (error) {
    console.error("Error activating client:", error);
    return { ok: false, data: { error: "Failed to activate client" } };
  }
}
