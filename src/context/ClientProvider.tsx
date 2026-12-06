import { useMemo, useState, ReactNode } from "react";
import type { ClientFormsStatus } from "../types/formStatusTypes";
import { ClientContext } from "./ClientContext";

export const ClientProvider = ({ children }: { children: ReactNode }) => {
  const [email, setEmail] = useState("");
  const [clientFormsStatus, setClientFormsStatus] =
    useState<ClientFormsStatus | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");

  const value = useMemo(
    () => ({
      email,
      setEmail,
      clientFormsStatus,
      setClientFormsStatus,
      successMessage,
      setSuccessMessage,
      error,
      setError,
    }),
    [email, clientFormsStatus, successMessage, error]
  );

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
};
