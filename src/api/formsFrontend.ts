import api from "./api";
import axios from "axios";
import { getErrorDisplay } from "../utils/getErrorDisplay";

export type Answers = Record<string | number, number>;

export async function sendFormToken(email: string, formType: string) {
  try {
    const response = await api.post(`/forms/send-token/${formType}`, { email });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while sending form token."
          ),
        },
      };
    }
    return { ok: false, data: { error: "Unexpected error occurred." } };
  }
}

export async function sendMultipleFormTokens(email: string) {
  try {
    const response = await api.post("/forms/send-multiple", { email });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while sending multiple form tokens."
          ),
        },
      };
    }
    return { ok: false, data: { error: "Unexpected error occurred." } };
  }
}

export async function validateFormToken(token: string) {
  try {
    const response = await api.get("/forms/validate-token", { params: { token } });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: { error: getErrorDisplay(error, "Unknown error validating token") },
      };
    }
    return { ok: false, data: { error: "Unexpected error occurred." } };
  }
}

export async function revokeFormToken(email: string, formType: string) {
  try {
    const response = await api.post(`/forms/revoke-token/${formType}`, { email });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while revoking form token."
          ),
        },
      };
    }
    return { ok: false, data: { error: "Unexpected error occurred." } };
  }
}

export type SubmitAnswersResult = { ok: boolean; error?: string; code?: string };

const submitAnswers =
  (path: string, networkError: string) =>
  async ({ token, answers }: { token: string; answers: Answers }): Promise<SubmitAnswersResult> => {
    try {
      await api.post(path, { token, answers });
      return { ok: true };
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        return { ok: false, error: getErrorDisplay(error, networkError), code: error.response?.data?.code };
      }
      return { ok: false, error: "Unexpected error occurred." };
    }
  };

export const submitBecksForm = submitAnswers("/forms/submit/becks", "Network error while submitting form.");
export const submitBurnsForm = submitAnswers("/forms/submit/burns", "Network error while submitting form.");
export const submitYSQForm = submitAnswers("/forms/submit/ysq", "Network error while submitting YSQ form.");
export const submitSMIForm = submitAnswers("/forms/submit/smi", "Network error while submitting SMI form.");

export async function updateClientInfo({
  token,
  name,
  dob,
}: {
  token: string;
  name: string;
  dob: string;
}) {
  try {
    await api.post("/forms/update-client-info", { token, name, dob });
    return { ok: true };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        error: getErrorDisplay(error, "Unknown error updating client info"),
      };
    }
    return { ok: false, error: "Unexpected error occurred." };
  }
}

export type SmiForm = {
  id: string;
  submittedAt: string;
  smiScores: Record<string, number | null>;
};

export type FetchAllSmiFormsResult = {
  ok: boolean;
  data: {
    clientName?: string | null;
    smiForms?: SmiForm[];
    error?: string;
  };
};

export async function fetchAllSmiForms(
  email: string
): Promise<FetchAllSmiFormsResult> {
  try {
    const response = await api.get<{
      clientName: string | null;
      smiForms: SmiForm[];
    }>("/forms/smi/all", { params: { email } });
    return { ok: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      return {
        ok: false,
        data: {
          error: getErrorDisplay(
            error,
            "Network error while fetching SMI forms."
          ),
        },
      };
    }
    return {
      ok: false,
      data: { error: "An unexpected error occurred while fetching SMI forms." },
    };
  }
}
