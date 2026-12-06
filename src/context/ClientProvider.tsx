import { useState, ReactNode } from "react";
import type { ClientFormsStatus } from "../types/formStatusTypes";
import { ClientContext } from "./ClientContext";

export const ClientProvider = ({ children }: { children: ReactNode }) => {
  const [email, setEmail] = useState("");
  const [clientFormsStatus, setClientFormsStatus] =
    useState<ClientFormsStatus | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <ClientContext.Provider
      value={{
        email,
        setEmail,
        clientFormsStatus,
        setClientFormsStatus,
        successMessage,
        setSuccessMessage,
        error,
        setError,
      }}
    >
      {children}
    </ClientContext.Provider>
  );
};
