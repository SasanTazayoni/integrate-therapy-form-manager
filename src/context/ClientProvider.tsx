import { useMemo, useState, ReactNode } from "react";
import type { ClientFormsStatus } from "../../backend/data/apiTypes";
import { ClientContext } from "./ClientContext";

export const ClientProvider = ({ children }: { children: ReactNode }) => {
  const [email, setEmail] = useState("");
  const [clientFormsStatus, setClientFormsStatus] =
    useState<ClientFormsStatus | null>(null);

  const value = useMemo(
    () => ({ email, setEmail, clientFormsStatus, setClientFormsStatus }),
    [email, clientFormsStatus]
  );

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
};
