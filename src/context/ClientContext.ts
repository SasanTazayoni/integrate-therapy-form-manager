import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { ClientFormsStatus } from "../../backend/data/apiTypes";

export type ClientContextType = {
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  clientFormsStatus: ClientFormsStatus | null;
  setClientFormsStatus: Dispatch<SetStateAction<ClientFormsStatus | null>>;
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
