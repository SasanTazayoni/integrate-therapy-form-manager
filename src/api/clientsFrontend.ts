import api from "./api";
import axios from "axios";
import { getErrorDisplay } from "../utils/getErrorDisplay";
import type { ClientFormsStatus } from "../types/formStatusTypes";

export type Client = {
  id: string;
  name: string;
  email: string;
};

type FetchClientStatusResult =
  | { ok: true; data: ClientFormsStatus }
  | { ok: false; data: { error: string } };

type AddClientResult =
  | { ok: true; data: ClientFormsStatus }
  | { ok: false; data: { error: string } };

export async function fetchClientStatus(
  email: string
): Promise<FetchClientStatusResult> {
  try {
    const response = await api.get<ClientFormsStatus>("/clients/form-status", {
      params: { email },
    });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while fetching client status."
          ),
        },
      };
    }
    return {
      ok: false,
      data: {
        error: "An unexpected error occurred while fetching client status.",
      },
    };
  }
}

export async function addClient(email: string): Promise<AddClientResult> {
  try {
    const response = await api.post<ClientFormsStatus>("/clients/add", { email });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(error, "Network error while adding client."),
        },
      };
    }
    return {
      ok: false,
      data: { error: "An unexpected error occurred while adding client." },
    };
  }
}

type DeleteClientResult =
  | { ok: true; data: { message: string } }
  | { ok: false; data: { error: string } };

export async function deleteClient(email: string): Promise<DeleteClientResult> {
  try {
    const response = await api.delete<{ message: string }>("/clients/by-email", {
      params: { email },
    });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(error, "Network error while deleting client."),
        },
      };
    }
    return {
      ok: false,
      data: { error: "An unexpected error occurred while deleting client." },
    };
  }
}


type ClientStatusResponse = {
  message: string;
  client: {
    id: string;
    email: string;
    name: string;
    status: string;
    inactivated_at: string | null;
    delete_inactive: string | null;
  };
};

type ClientStatusResult =
  | { ok: true; data: ClientStatusResponse }
  | { ok: false; data: { error: string } };

export async function deactivateClient(
  email: string
): Promise<ClientStatusResult> {
  try {
    const response = await api.patch<ClientStatusResponse>(
      "/clients/deactivate",
      null,
      { params: { email } }
    );
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while deactivating client."
          ),
        },
      };
    }
    return {
      ok: false,
      data: {
        error: "An unexpected error occurred while deactivating client.",
      },
    };
  }
}

export async function activateClient(
  email: string
): Promise<ClientStatusResult> {
  try {
    const response = await api.patch<ClientStatusResponse>(
      "/clients/activate",
      null,
      { params: { email } }
    );
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(error, "Network error while activating client."),
        },
      };
    }
    return {
      ok: false,
      data: { error: "An unexpected error occurred while activating client." },
    };
  }
}
