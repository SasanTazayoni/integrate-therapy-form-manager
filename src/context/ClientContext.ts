import { createContext, useContext } from "react";
import type { ClientFormsStatus } from "../types/formStatusTypes";

export type ClientContextType = {
  email: string;
  setEmail: (email: string) => void;
  clientFormsStatus: ClientFormsStatus | null;
  setClientFormsStatus: (status: ClientFormsStatus | null) => void;
  successMessage: string;
  setSuccessMessage: (msg: string) => void;
  error: string;
  setError: (msg: string) => void;
};

export const ClientContext = createContext<ClientContextType | undefined>(
  undefined
);

export const useClientContext = () => {
  const context = useContext(ClientContext);
  if (!context)
    throw new Error("useClientContext must be used within ClientProvider");
  return context;
};
