import { AuditEventType, Form, FormStatus, Prisma } from "../../generated/prisma/client";
import { Response } from "express";
import prisma from "../../prisma/client";
import { recordAudit } from "../../utils/audit";
import { FormType } from "../../data/formTypes";
import { computeExpiry, generateToken, hashToken } from "../../utils/tokens";

export type FormLink = { formType: FormType; token: string };

export async function createAndSendForms(
  client_id: string,
  formTypes: FormType[],
  sendEmail: (links: FormLink[]) => Promise<void>
): Promise<Form[]> {
  const now = new Date();
  const links: FormLink[] = formTypes.map((formType) => ({ formType, token: generateToken() }));

  const forms = await prisma.$transaction(async (tx) => {
    await tx.form.updateMany({
      where: {
        client_id,
        form_type: { in: formTypes },
        status: FormStatus.pending,
        token_expires_at: { lt: now },
      },
      data: { status: FormStatus.expired },
    });

    const created: Form[] = [];
    for (const link of links) {
      created.push(
        await tx.form.create({
          data: {
            client_id,
            form_type: link.formType,
            token_hash: hashToken(link.token),
            token_sent_at: now,
            token_expires_at: computeExpiry(now),
          },
        })
      );
    }
    return created;
  });

  try {
    await sendEmail(links);
  } catch (error) {
    await prisma.form.deleteMany({ where: { id: { in: forms.map((form) => form.id) } } });
    throw error;
  }

  try {
    await recordAudit(
      prisma,
      forms.map((form) => ({
        event: AuditEventType.form_sent,
        client_id,
        form_id: form.id,
        form_type: form.form_type,
      }))
    );
  } catch (error) {
    console.error("Failed to record form_sent audit events:", error);
  }

  return forms;
}

export function sendFormsErrorResponse(error: unknown, res: Response, handler: string) {
  if (error instanceof Error && error.message === "Email delivery failed") {
    console.error(`Email delivery failed in ${handler}:`, error.cause);
    return res.status(502).json({
      error:
        "The email could not be delivered, so no form was sent. Check the client's email address and try again.",
    });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return res.status(409).json({ error: "Active token already exists for this form" });
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientInitializationError
  ) {
    console.error(`Database error in ${handler}:`, error);
    return res.status(503).json({
      error: "Service temporarily unavailable. Please try again in a moment.",
    });
  }
  console.error(`Unexpected error in ${handler}:`, error);
  return res.status(500).json({
    error: "Something went wrong. If this keeps happening please contact support.",
  });
}
