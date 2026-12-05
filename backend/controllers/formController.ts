import { Request, Response } from "express";
import prisma from "../prisma/client";
import { ClientStatus, FormStatus } from "@prisma/client";
import { sendFormLink } from "../utils/sendFormLink";
import { FORM_TYPES, FormType } from "../data/formTypes";
import { findClientByEmail } from "../utils/clientUtils";
import { parseDateStrict } from "../utils/dates";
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
    const result = await prisma.form.updateMany({
      where: {
        clientId: client.id,
        form_type: formType,
        status: FormStatus.pending,
      },
      data: { status: FormStatus.revoked, revoked_at: now },
    });

    if (result.count === 0) {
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
