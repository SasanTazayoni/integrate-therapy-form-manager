import api from "./api";
import { request } from "./request";
import type { ClientFormsStatus, MessageResponse } from "../../backend/data/apiTypes";

export const fetchClientStatus = (email: string) =>
  request(
    () => api.get<ClientFormsStatus>("/clients/form-status", { params: { email } }),
    "Network error while fetching client status."
  );

export const addClient = (email: string) =>
  request(() => api.post<MessageResponse>("/clients/add", { email }), "Network error while adding client.");

export const deleteClient = (email: string) =>
  request(
    () => api.delete<MessageResponse>("/clients/by-email", { params: { email } }),
    "Network error while deleting client."
  );

export const deactivateClient = (email: string) =>
  request(
    () => api.patch<MessageResponse>("/clients/deactivate", null, { params: { email } }),
    "Network error while deactivating client."
  );

export const activateClient = (email: string) =>
  request(
    () => api.patch<MessageResponse>("/clients/activate", null, { params: { email } }),
    "Network error while activating client."
  );
