import { Request, Response } from "express";
import { getClientFormsStatus, createClient } from "./clientsService";
import { deleteClientByEmail } from "./clientDeletion";
import { deactivateClient, activateClient } from "./clientStatus";
import { BadRequestError, respondWithError } from "../utils/httpErrors";
import { queryString } from "../utils/queryString";

const requireEmail = (req: Request): string => {
  const email = queryString(req.query.email);
  if (!email) throw new BadRequestError("Email is required");
  return email;
};

export const getClientFormsStatusHandler = async (req: Request, res: Response) => {
  try {
    const result = await getClientFormsStatus(queryString(req.query.email));
    return res.json({
      exists: result.clientExists,
      clientName: result.clientName,
      clientDob: result.clientDob,
      inactive: result.inactive,
      forms: result.formsStatus,
      formsCompleted: result.formsCompleted,
      scores: result.scores,
    });
  } catch (error) {
    return respondWithError(res, error, "Internal server error");
  }
};

export const createClientHandler = async (req: Request, res: Response) => {
  try {
    const { email, name, dob } = req.body;
    const client = await createClient({ email, name, dob });
    return res.status(201).json(client);
  } catch (error) {
    return respondWithError(res, error, "Failed to create client");
  }
};

export const deleteClientByEmailHandler = async (req: Request, res: Response) => {
  try {
    const client = await deleteClientByEmail(requireEmail(req));
    return res.json({ message: "Client and all forms deleted", client });
  } catch (error) {
    return respondWithError(res, error, "Failed to delete client");
  }
};

export const deactivateClientHandler = async (req: Request, res: Response) => {
  try {
    const client = await deactivateClient(requireEmail(req));
    return res.json({ message: "Client deactivated", client });
  } catch (error) {
    return respondWithError(res, error, "Failed to deactivate client");
  }
};

export const activateClientHandler = async (req: Request, res: Response) => {
  try {
    const client = await activateClient(requireEmail(req));
    return res.json({ message: "Client activated", client });
  } catch (error) {
    return respondWithError(res, error, "Failed to activate client");
  }
};
