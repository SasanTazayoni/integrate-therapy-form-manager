import { Request, Response } from "express";
import { getClientFormsStatus, createClient } from "./clientsService";
import { deleteClientByEmail } from "./clientDeletion";
import { deactivateClient, activateClient } from "./clientStatus";
import { BadRequestError, respondWithError } from "../utils/httpErrors";
import { queryString } from "../utils/queryString";
import type { ApiError, ClientFormsStatus, MessageResponse } from "../data/apiTypes";

const requireEmail = (req: Request): string => {
  const email = queryString(req.query.email);
  if (!email) throw new BadRequestError("Email is required");
  return email;
};

export const getClientFormsStatusHandler = async (req: Request, res: Response<ClientFormsStatus | ApiError>) => {
  try {
    return res.json(await getClientFormsStatus(queryString(req.query.email)));
  } catch (error) {
    return respondWithError(res, error, "Internal server error");
  }
};

export const createClientHandler = async (req: Request, res: Response<MessageResponse | ApiError>) => {
  try {
    const { email, name, dob } = req.body ?? {};
    await createClient({ email, name, dob });
    return res.status(201).json({ message: "Client added" });
  } catch (error) {
    return respondWithError(res, error, "Failed to create client");
  }
};

const messageHandler =
  (action: (email: string) => Promise<unknown>, message: string, fallbackMessage: string) =>
  async (req: Request, res: Response<MessageResponse | ApiError>) => {
    try {
      await action(requireEmail(req));
      return res.json({ message });
    } catch (error) {
      return respondWithError(res, error, fallbackMessage);
    }
  };

export const deleteClientByEmailHandler = messageHandler(
  deleteClientByEmail,
  "Client and all forms deleted",
  "Failed to delete client"
);

export const deactivateClientHandler = messageHandler(
  deactivateClient,
  "Client deactivated",
  "Failed to deactivate client"
);

export const activateClientHandler = messageHandler(activateClient, "Client activated", "Failed to activate client");
