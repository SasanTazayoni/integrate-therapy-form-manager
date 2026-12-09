import { Request, Response } from "express";
import { AuditEventType, ClientStatus, FormStatus, Prisma } from "../generated/prisma/client";
import prisma from "../prisma/client";
import { recordAudit } from "../utils/audit";
import { FormType } from "../data/formTypes";
import type { ApiError, MessageResponse } from "../data/apiTypes";
import { requireValidForm } from "./formControllerHelpers/formTokenHelpers";
import { scoreBai, scoreBdi, scoreSmi, scoreYsq } from "../utils/scoring";
import { BadRequestError, InvalidTokenError, respondWithError } from "../utils/httpErrors";

type SubmitRequest = Request<Record<string, string>, unknown, { token?: unknown; answers?: unknown }>;

function submitHandler<Scores>(
  formType: FormType,
  score: (answers: unknown) => Scores | null,
  saveResult: (tx: Prisma.TransactionClient, form_id: string, scores: Scores) => Promise<unknown>
) {
  return async (req: SubmitRequest, res: Response<MessageResponse | ApiError>) => {
    try {
      const { token, answers } = req.body ?? {};
      if (typeof token !== "string" || !token || answers === undefined) {
        throw new BadRequestError("Missing required fields", "MISSING_FIELDS");
      }

      const form = await requireValidForm(token);
      if (form.form_type !== formType) throw new InvalidTokenError();

      const scores = score(answers);
      if (!scores) {
        throw new BadRequestError("Please answer every question using the options provided.", "INVALID_ANSWERS");
      }

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.form.updateMany({
          where: {
            id: form.id,
            status: FormStatus.pending,
            token_expires_at: { gte: now },
            client: { status: ClientStatus.active },
          },
          data: { status: FormStatus.submitted, submitted_at: now },
        });
        if (count !== 1) throw new InvalidTokenError();
        await saveResult(tx, form.id, scores);
        await recordAudit(tx, [
          { event: AuditEventType.form_submitted, client_id: form.client_id, form_id: form.id, form_type: formType },
        ]);
      });

      return res.json({ message: "Form submitted" });
    } catch (error) {
      return respondWithError(res, error, "Failed to submit form", "SUBMIT_ERROR");
    }
  };
}

export const submitBecksForm = submitHandler("BECKS", scoreBdi, (tx, form_id, scores) =>
  tx.bdiResult.create({ data: { form_id, ...scores } })
);

export const submitBurnsForm = submitHandler("BURNS", scoreBai, (tx, form_id, scores) =>
  tx.baiResult.create({ data: { form_id, ...scores } })
);

export const submitYSQForm = submitHandler("YSQ", scoreYsq, (tx, form_id, scores) =>
  tx.ysqResult.create({ data: { form_id, ...scores } })
);

export const submitSMIForm = submitHandler("SMI", scoreSmi, (tx, form_id, scores) =>
  tx.smiResult.create({ data: { form_id, ...scores } })
);
