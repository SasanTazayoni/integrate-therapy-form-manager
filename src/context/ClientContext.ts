import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { ClientFormsStatus } from "../types/formStatusTypes";

export type ClientContextType = {
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  clientFormsStatus: ClientFormsStatus | null;
  setClientFormsStatus: Dispatch<SetStateAction<ClientFormsStatus | null>>;
  successMessage: string;
  setSuccessMessage: Dispatch<SetStateAction<string>>;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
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
