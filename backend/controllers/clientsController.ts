import { Request, Response } from "express";
import { getClientFormsStatus, createClient } from "./clientsService";
import { deleteClientByEmail } from "./clientDeletion";
import { deactivateClient, activateClient } from "./clientStatus";
import { respondWithError } from "../utils/httpErrors";
import { requireEmail } from "../utils/clientInput";
import { bodyFields } from "../utils/requestBody";
import type { ApiError, ClientFormsStatus, MessageResponse } from "../data/apiTypes";

export const getClientFormsStatusHandler = async (req: Request, res: Response<ClientFormsStatus | ApiError>) => {
  try {
    return res.json(await getClientFormsStatus(req.query.email));
  } catch (error) {
    return respondWithError(res, error, "Internal server error");
  }
};

export const createClientHandler = async (req: Request, res: Response<MessageResponse | ApiError>) => {
  try {
    const { email, name, dob } = bodyFields(req.body);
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
      await action(requireEmail(req.query.email));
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
