import { Request, Response } from "express";
import prisma from "../prisma/client";
import { AuditEventType, ClientStatus, FormStatus, type SmiResult } from "@prisma/client";
import { recordAudit } from "../utils/audit";
import { smiBoundaries } from "../data/SMIBoundariesBackend";
import { sendFormLink } from "../utils/sendFormLink";
import { FORM_TYPES, FormType } from "../data/formTypes";
import { findClientByEmail } from "../utils/clientUtils";
import { parseDateOfBirth } from "../utils/dates";
import { getValidFormByToken, validateTokenOrFail } from "./formControllerHelpers/formTokenHelpers";
import { createAndSendForms, sendFormsErrorResponse } from "./formControllerHelpers/sendForms";
import { mapFormSafe } from "../utils/formHelpers";
import { sendMultipleFormLinks } from "../utils/sendMultipleFormLinks";
import { normalizeEmail } from "../utils/normalizeEmail";

const INACTIVE_CLIENT_ERROR =
  "This client is inactive. Activate them before sending forms.";

export const sendForm = async (
  req: Request<{ formType: FormType }, unknown, { email: string }>,
  res: Response
) => {
  const { email } = req.body;
  const { formType } = req.params;

  if (!email || !formType || !FORM_TYPES.includes(formType)) {
    return res.status(400).json({ error: "Invalid input" });
  }

  try {
    const client = await findClientByEmail(email);
    if (!client) return res.status(404).json({ error: "Client not found" });
    if (client.status !== ClientStatus.active) {
      return res.status(409).json({ error: INACTIVE_CLIENT_ERROR });
    }

    const [form] = await createAndSendForms(client.id, [formType], ([link]) =>
      sendFormLink({
        to: client.email,
        token: link.token,
        formType,
        clientName: client.name ?? undefined,
      })
    );

    return res
      .status(201)
      .json({ message: "Form sent via email", form: mapFormSafe(form) });
  } catch (error) {
    return sendFormsErrorResponse(error, res, "sendForm");
  }
};

export const sendMultipleForms = async (
  req: Request<Record<string, string>, unknown, { email: string }>,
  res: Response
) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email required" });

  try {
    const client = await findClientByEmail(email);
    if (!client) return res.status(404).json({ error: "Client not found" });
    if (client.status !== ClientStatus.active) {
      return res.status(409).json({ error: INACTIVE_CLIENT_ERROR });
    }

    const blocking = await prisma.form.findMany({
      where: {
        clientId: client.id,
        OR: [
          { status: FormStatus.pending, token_expires_at: { gte: new Date() } },
          { status: FormStatus.submitted, form_type: { not: "SMI" } },
        ],
      },
      select: { form_type: true },
    });
    const blockedTypes = new Set(blocking.map((form) => form.form_type));
    const typesToSend = FORM_TYPES.filter((type) => !blockedTypes.has(type));

    if (typesToSend.length === 0) {
      return res.status(409).json({
        error: "No forms to send. Active tokens or submitted forms already exist.",
      });
    }

    const forms = await createAndSendForms(client.id, typesToSend, (links) =>
      sendMultipleFormLinks({
        email: client.email,
        clientName: client.name ?? undefined,
        links,
      })
    );

    return res.status(201).json({
      message: "Forms sent via email",
      sentForms: forms.map(mapFormSafe),
    });
  } catch (error) {
    return sendFormsErrorResponse(error, res, "sendMultipleForms");
  }
};

export const validateToken = async (
  req: Request<Record<string, string>, unknown, unknown, { token?: string }>,
  res: Response
) => {
  const token = req.query.token;

  if (!token || typeof token !== "string") {
    return res.status(400).json({ valid: false, message: "Missing token" });
  }

  try {
    const form = await getValidFormByToken(token);

    if (!form) {
      return res
        .status(403)
        .json({ valid: false, message: "Token is invalid or expired" });
    }

    return res.json({
      valid: true,
      questionnaire: form.form_type,
      client: {
        name: form.client.name ?? null,
        dob: form.client.dob ?? null,
      },
    });
  } catch (error) {
    console.error("Error validating token:", error);
    return res
      .status(500)
      .json({ valid: false, message: "Server error validating token" });
  }
};

export const revokeFormToken = async (
  req: Request<{ formType: FormType }, unknown, { email: string }>,
  res: Response
) => {
  const { formType } = req.params;
  const { email } = req.body;

  if (!email || !formType || !FORM_TYPES.includes(formType)) {
    return res.status(400).json({ error: "Invalid input" });
  }

  try {
    const client = await findClientByEmail(email);
    if (!client) return res.status(404).json({ error: "Client not found" });

    const now = new Date();
    const revoked = await prisma.$transaction(async (tx) => {
      const forms = await tx.form.updateManyAndReturn({
        where: {
          clientId: client.id,
          form_type: formType,
          status: FormStatus.pending,
        },
        data: { status: FormStatus.revoked, revoked_at: now },
        select: { id: true },
      });
      await recordAudit(
        tx,
        forms.map((form) => ({
          event: AuditEventType.form_revoked,
          clientId: client.id,
          formId: form.id,
          formType,
        }))
      );
      return forms;
    });

    if (revoked.length === 0) {
      return res
        .status(404)
        .json({ error: "No active form tokens found to revoke" });
    }

    return res.json({
      message: "Form token(s) revoked successfully",
      revokedAt: now,
    });
  } catch (error) {
    console.error("Error revoking form token:", error);
    return res.status(500).json({ error: "Failed to revoke form token" });
  }
};

export const updateClientInfo = async (req: Request, res: Response) => {
  const { token, name, dob } = req.body ?? {};

  if (typeof token !== "string" || !token) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (!trimmedName) {
    return res.status(400).json({ error: "Please enter your full name" });
  }
  if (trimmedName.length > 100) {
    return res.status(400).json({ error: "Name must be 100 characters or fewer" });
  }

  const parsedDob = parseDateOfBirth(dob);
  if (!parsedDob) {
    return res.status(400).json({ error: "Please enter a valid date of birth" });
  }

  try {
    const form = await validateTokenOrFail(token, res);
    if (!form) return;

    await prisma.$transaction(async (tx) => {
      await tx.client.update({
        where: { id: form.client.id },
        data: { name: trimmedName, dob: parsedDob },
      });
      await recordAudit(tx, [
        {
          event: AuditEventType.client_info_updated,
          clientId: form.client.id,
          formId: form.id,
          formType: form.form_type,
        },
      ]);
    });

    return res.json({ success: true });
  } catch (error) {
    console.error("Error updating client info:", error);
    return res.status(500).json({ error: "Server error updating client info" });
  }
};

export const getAllSubmittedSMIForms = async (req: Request, res: Response) => {
  const emailRaw = req.query.email as string | undefined;

  if (!emailRaw) {
    return res.status(400).json({ error: "Email is required" });
  }

  const email = normalizeEmail(emailRaw);

  try {
    const client = await prisma.client.findUnique({
      where: { email },
      include: {
        forms: {
          where: { form_type: "SMI", smiResult: { isNot: null } },
          orderBy: { submitted_at: "desc" },
          include: { smiResult: true },
        },
      },
    });

    if (!client) {
      return res.status(404).json({ error: "Client not found" });
    }

    const results = client.forms.map((form) => ({
      id: form.id,
      submittedAt: form.submitted_at,
      smiScores: Object.fromEntries(
        Object.keys(smiBoundaries).map((key) => [
          key.replace(/^smi_|_score$/g, ""),
          form.smiResult?.[key as keyof SmiResult] ?? null,
        ])
      ),
    }));

    return res.json({ clientName: client.name ?? null, smiForms: results });
  } catch (error) {
    console.error("Error retrieving SMI submissions:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};
