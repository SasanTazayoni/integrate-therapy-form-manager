import { Request, Response } from "express";
import prisma from "../prisma/client";
import { Form, Prisma } from "@prisma/client";
import { sendFormLink } from "../utils/sendFormLink";
import { FORM_TYPES, FormType } from "../data/formTypes";
import { generateToken, computeExpiry } from "../utils/tokens";
import { findClientByEmail } from "../utils/clientUtils";
import { deactivateInvalidActiveForms } from "../utils/formUtils";
import { parseDateStrict } from "../utils/dates";
import { getValidFormByToken, validateTokenOrFail } from "./formControllerHelpers/formTokenHelpers";
import { mapFormSafe } from "../utils/formHelpers";
import { sendMultipleFormLinks } from "../utils/sendMultipleFormLinks";
import { normalizeEmail } from "../utils/normalizeEmail";
import { CLIENT_STATUS } from "../data/clientStatus";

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
    if (client.status !== CLIENT_STATUS.ACTIVE) {
      return res.status(409).json({ error: INACTIVE_CLIENT_ERROR });
    }

    await deactivateInvalidActiveForms(client.id, formType);

    const existingForm = await prisma.form.findFirst({
      where: { clientId: client.id, form_type: formType, is_active: true },
    });

    if (existingForm) {
      return res
        .status(400)
        .json({ error: "Active token already exists for this form" });
    }

    const token = generateToken();
    const now = new Date();
    const expiresAt = computeExpiry(now);

    const form = await prisma.form.create({
      data: {
        token,
        clientId: client.id,
        form_type: formType,
        token_sent_at: now,
        token_expires_at: expiresAt,
        is_active: true,
        submitted_at: null,
      },
    });

    await sendFormLink({
      to: client.email,
      token,
      formType,
      clientName: client.name ?? undefined,
    });

    return res
      .status(201)
      .json({ message: "Form sent via email", form: mapFormSafe(form) });
  } catch (error) {
    if (error instanceof Error && error.message === "Email delivery failed") {
      console.error("Email delivery failed:", error.cause);
      return res.status(502).json({
        error:
          "The form was created but the email could not be delivered. Check the client's email address.",
      });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError ||
      error instanceof Prisma.PrismaClientInitializationError
    ) {
      console.error("Database error in sendForm:", error);
      return res.status(503).json({
        error: "Service temporarily unavailable. Please try again in a moment.",
      });
    }
    console.error("Unexpected error in sendForm:", error);
    return res.status(500).json({
      error: "Something went wrong. If this keeps happening please contact support.",
    });
  }
};

export const sendMultipleForms = async (
  req: Request<Record<string, string>, unknown, { email: string }>,
  res: Response
) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email required" });

  const createdForms: Form[] = [];

  try {
    const client = await findClientByEmail(email);
    if (!client) return res.status(404).json({ error: "Client not found" });
    if (client.status !== CLIENT_STATUS.ACTIVE) {
      return res.status(409).json({ error: INACTIVE_CLIENT_ERROR });
    }

    const now = new Date();

    await prisma.form.updateMany({
      where: {
        clientId: client.id,
        form_type: { in: [...FORM_TYPES] },
        is_active: true,
        OR: [
          { token_expires_at: { lt: now } },
          { submitted_at: { not: null } },
        ],
      },
      data: { is_active: false },
    });

    const existingForms = await prisma.form.findMany({
      where: { clientId: client.id },
    });

    for (const formType of FORM_TYPES) {
      const existingActiveForm = existingForms.find(
        (f) => f.form_type === formType && f.is_active
      );
      const submittedForm = existingForms.find(
        (f) => f.form_type === formType && f.submitted_at !== null
      );

      if (existingActiveForm || (submittedForm && formType !== "SMI")) continue;

      const token = generateToken();
      const expiresAt = computeExpiry(now);

      const form = await prisma.form.create({
        data: {
          token,
          clientId: client.id,
          form_type: formType,
          token_sent_at: now,
          token_expires_at: expiresAt,
          is_active: true,
          submitted_at: null,
        },
      });

      createdForms.push(form);
    }

    if (createdForms.length === 0) {
      return res.status(409).json({
        message:
          "No forms to send. Active tokens or submitted forms already exist.",
      });
    }

    await sendMultipleFormLinks({
      email: client.email,
      clientName: client.name ?? undefined,
      forms: createdForms,
    });

    return res.status(201).json({
      message: "Forms sent via email",
      sentForms: createdForms.map(mapFormSafe),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Email delivery failed") {
      if (createdForms.length > 0) {
        await prisma.form.deleteMany({
          where: { id: { in: createdForms.map((form) => form.id) } },
        });
      }
      console.error("Email delivery failed:", error.cause);
      return res.status(502).json({
        error:
          "The email could not be delivered and the form tokens have been cancelled. Please check the client's email address and try again.",
      });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError ||
      error instanceof Prisma.PrismaClientInitializationError
    ) {
      console.error("Database error in sendMultipleForms:", error);
      return res.status(503).json({
        error: "Service temporarily unavailable. Please try again in a moment.",
      });
    }
    console.error("Unexpected error in sendMultipleForms:", error);
    return res.status(500).json({
      error: "Something went wrong. If this keeps happening please contact support.",
    });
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

    const result = await prisma.form.updateMany({
      where: {
        clientId: client.id,
        form_type: formType,
        is_active: true,
      },
      data: { is_active: false, revoked_at: new Date() },
    });

    if (result.count === 0) {
      return res
        .status(404)
        .json({ error: "No active form tokens found to revoke" });
    }

    const revokedForm = await prisma.form.findFirst({
      where: {
        clientId: client.id,
        form_type: formType,
        is_active: false,
        revoked_at: { not: null },
      },
      orderBy: { revoked_at: "desc" },
    });

    return res.json({
      message: "Form token(s) revoked successfully",
      revokedAt: revokedForm?.revoked_at ?? null,
    });
  } catch (error) {
    console.error("Error revoking form token:", error);
    return res.status(500).json({ error: "Failed to revoke form token" });
  }
};

export const updateClientInfo = async (req: Request, res: Response) => {
  const { token, name, dob } = req.body;

  if (!token || !name || !dob) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  if (name.length > 100) {
    return res.status(400).json({ message: "Name is too long" });
  }

  try {
    const form = await validateTokenOrFail(token, res);
    if (!form) return;

    if (!form.client) {
      return res.status(404).json({ message: "Form or client not found" });
    }

    const parsedDob = parseDateStrict(dob);
    if (!parsedDob) {
      return res.status(400).json({ message: "Invalid date of birth" });
    }

    await prisma.client.update({
      where: { id: form.client.id },
      data: { name, dob: parsedDob },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error("Error updating client info:", error);
    return res
      .status(500)
      .json({ message: "Server error updating client info" });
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
          where: { form_type: "SMI", submitted_at: { not: null } },
          orderBy: { submitted_at: "desc" },
        },
      },
    });

    if (!client) {
      return res.status(404).json({ error: "Client not found" });
    }

    const results = client.forms.map((form) => ({
      id: form.id,
      submittedAt: form.submitted_at,
      smiScores: {
        dp: form.smi_dp_score,
        dss: form.smi_dss_score,
        ba: form.smi_ba_score,
        sa: form.smi_sa_score,
        cs: form.smi_cs_score,
        ic: form.smi_ic_score,
        uc: form.smi_uc_score,
        cc: form.smi_cc_score,
        vc: form.smi_vc_score,
        dc: form.smi_dc_score,
        pp: form.smi_pp_score,
        ac: form.smi_ac_score,
        ec: form.smi_ec_score,
        ha: form.smi_ha_score,
      },
    }));

    return res.json({ clientName: client.name ?? null, smiForms: results });
  } catch (error) {
    console.error("Error retrieving SMI submissions:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};
