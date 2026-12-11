import { Request, Response } from "express";
import prisma from "../prisma/client";
import { AuditEventType, ClientStatus, FormStatus } from "../generated/prisma/client";
import { recordAudit } from "../utils/audit";
import { sendFormLink, sendMultipleFormLinks } from "../utils/formEmails";
import { FORM_TYPES, isFormType, REPEATABLE_FORM_TYPES } from "../data/formTypes";
import type {
  ApiError,
  MessageResponse,
  RevokeFormResponse,
  SmiHistoryResponse,
  ValidateTokenResponse,
} from "../data/apiTypes";
import { findClientByEmail } from "./clientsRepository";
import { INVALID_DOB, parseDateOfBirth, toIsoDate } from "../utils/dates";
import { requireValidForm } from "./formControllerHelpers/formTokenHelpers";
import { createAndSendForms, sendFormsErrorResponse } from "./formControllerHelpers/sendForms";
import { labelSmiScores } from "../utils/labelScores";
import { requireEmail, requireName } from "../utils/clientInput";
import { bodyFields } from "../utils/requestBody";
import { queryString } from "../utils/queryString";
import {
  BadRequestError,
  CLIENT_NOT_FOUND,
  ConflictError,
  NotFoundError,
  respondWithError,
} from "../utils/httpErrors";

export const DETAILS_ALREADY_SAVED = "Your details are already saved.";

const INACTIVE_CLIENT_ERROR =
  "This client is inactive. Activate them before sending forms.";

type FormTypeRequest = Request<{ formType: string }, unknown, unknown>;

export const INVALID_FORM_TYPE = "Invalid form type";

const requireEmailAndFormType = (req: FormTypeRequest) => {
  const { formType } = req.params;
  if (!isFormType(formType)) throw new BadRequestError(INVALID_FORM_TYPE);
  return { email: requireEmail(bodyFields(req.body).email), formType };
};

const requireClient = async (email: string) => {
  const client = await findClientByEmail(email);
  if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);
  return client;
};

const requireActiveClient = async (email: string) => {
  const client = await requireClient(email);
  if (client.status !== ClientStatus.active) throw new ConflictError(INACTIVE_CLIENT_ERROR);
  return client;
};

export const sendForm = async (req: FormTypeRequest, res: Response<MessageResponse | ApiError>) => {
  try {
    const { email, formType } = requireEmailAndFormType(req);
    const client = await requireActiveClient(email);

    await createAndSendForms(client.id, [formType], ([link]) => {
      if (!link) throw new Error("No link was created for the form");
      return sendFormLink({
        to: client.email,
        token: link.token,
        formType,
        clientName: client.name ?? undefined,
      });
    });

    return res.status(201).json({ message: "Form sent via email" });
  } catch (error) {
    return sendFormsErrorResponse(error, res, "sendForm");
  }
};

export const sendMultipleForms = async (
  req: Request<Record<string, string>, unknown, unknown>,
  res: Response<MessageResponse | ApiError>
) => {
  try {
    const client = await requireActiveClient(requireEmail(bodyFields(req.body).email));

    const blocking = await prisma.form.findMany({
      where: {
        client_id: client.id,
        OR: [
          { status: FormStatus.pending, token_expires_at: { gte: new Date() } },
          { status: FormStatus.submitted, form_type: { notIn: REPEATABLE_FORM_TYPES } },
        ],
      },
      select: { form_type: true },
    });
    const blockedTypes = new Set(blocking.map((form) => form.form_type));
    const typesToSend = FORM_TYPES.filter((type) => !blockedTypes.has(type));

    if (typesToSend.length === 0) {
      throw new ConflictError("No forms to send. Active tokens or submitted forms already exist.");
    }

    await createAndSendForms(client.id, typesToSend, (links) =>
      sendMultipleFormLinks({
        email: client.email,
        clientName: client.name ?? undefined,
        links,
      })
    );

    return res.status(201).json({ message: "Forms sent via email" });
  } catch (error) {
    return sendFormsErrorResponse(error, res, "sendMultipleForms");
  }
};

export const validateToken = async (req: Request, res: Response<ValidateTokenResponse | ApiError>) => {
  try {
    const token = queryString(req.query.token);
    if (!token) throw new BadRequestError("Missing token");

    const form = await requireValidForm(token);

    return res.json({
      questionnaire: form.form_type,
      client: {
        name: form.client.name ?? null,
        dob: form.client.dob ? toIsoDate(form.client.dob) : null,
      },
    });
  } catch (error) {
    return respondWithError(res, error, "Server error validating token");
  }
};

export const revokeFormToken = async (req: FormTypeRequest, res: Response<RevokeFormResponse | ApiError>) => {
  try {
    const { email, formType } = requireEmailAndFormType(req);
    const client = await requireClient(email);

    const now = new Date();
    const revoked = await prisma.$transaction(async (tx) => {
      const forms = await tx.form.updateManyAndReturn({
        where: {
          client_id: client.id,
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
          client_id: client.id,
          form_id: form.id,
        }))
      );
      return forms;
    });

    if (revoked.length === 0) throw new NotFoundError("No active form tokens found to revoke");

    return res.json({
      message: "Form token(s) revoked successfully",
      revokedAt: now.toISOString(),
    });
  } catch (error) {
    return respondWithError(res, error, "Failed to revoke form token");
  }
};

export const updateClientInfo = async (req: Request, res: Response<MessageResponse | ApiError>) => {
  try {
    const { token, name, dob } = bodyFields(req.body);

    if (typeof token !== "string" || !token) throw new BadRequestError("Missing required fields");

    const trimmedName = requireName(name);

    const parsedDob = parseDateOfBirth(dob);
    if (!parsedDob) throw new BadRequestError(INVALID_DOB);

    const form = await requireValidForm(token);

    await prisma.$transaction(async (tx) => {
      const { count } = await tx.client.updateMany({
        where: { id: form.client.id, OR: [{ name: null }, { dob: null }] },
        data: { name: trimmedName, dob: parsedDob },
      });
      if (count === 0) throw new ConflictError(DETAILS_ALREADY_SAVED, "DETAILS_ALREADY_SAVED");
      await recordAudit(tx, [
        {
          event: AuditEventType.client_info_updated,
          client_id: form.client.id,
          form_id: form.id,
        },
      ]);
    });

    return res.json({ message: "Details saved" });
  } catch (error) {
    return respondWithError(res, error, "Server error updating client info");
  }
};

export const getAllSubmittedSMIForms = async (req: Request, res: Response<SmiHistoryResponse | ApiError>) => {
  try {
    const email = requireEmail(req.query.email);

    const client = await prisma.client.findUnique({
      where: { email },
      select: {
        name: true,
        forms: {
          where: { form_type: "SMI", smiResult: { isNot: null } },
          orderBy: { submitted_at: "desc" },
          select: {
            id: true,
            submitted_at: true,
            smiResult: { omit: { form_id: true, form_type: true } },
          },
        },
      },
    });

    if (!client) throw new NotFoundError(CLIENT_NOT_FOUND);

    const smiForms = client.forms.flatMap((form) =>
      form.smiResult
        ? [{ id: form.id, submittedAt: form.submitted_at?.toISOString() ?? null, scores: labelSmiScores(form.smiResult) }]
        : []
    );

    return res.json({ clientName: client.name ?? null, smiForms });
  } catch (error) {
    return respondWithError(res, error, "Failed to fetch SMI submissions");
  }
};
