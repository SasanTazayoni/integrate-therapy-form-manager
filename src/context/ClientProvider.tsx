import { useEffect, useMemo, useState, ReactNode } from "react";
import type { ClientFormsStatus } from "../../backend/data/apiTypes";
import { ClientContext } from "./ClientContext";
import { SESSION_EXPIRED_EVENT, SESSION_LOCKED_EVENT } from "../api/authSession";

export const ClientProvider = ({ children }: { children: ReactNode }) => {
  const [email, setEmail] = useState("");
  const [clientFormsStatus, setClientFormsStatus] =
    useState<ClientFormsStatus | null>(null);

  useEffect(() => {
    const clearClient = () => {
      setEmail("");
      setClientFormsStatus(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, clearClient);
    window.addEventListener(SESSION_LOCKED_EVENT, clearClient);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, clearClient);
      window.removeEventListener(SESSION_LOCKED_EVENT, clearClient);
    };
  }, []);

  const value = useMemo(
    () => ({ email, setEmail, clientFormsStatus, setClientFormsStatus }),
    [email, clientFormsStatus]
  );

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
};
