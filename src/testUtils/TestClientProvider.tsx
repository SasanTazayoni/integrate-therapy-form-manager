import type { ReactNode } from "react";
import { ClientContext, type ClientContextType } from "../context/ClientContext";
import { useStatefulClientContext } from "./statefulClientContext";

export default function TestClientProvider({
  value,
  children,
}: {
  value: ClientContextType;
  children: ReactNode;
}) {
  const context = useStatefulClientContext(value);
  return <ClientContext.Provider value={context}>{children}</ClientContext.Provider>;
}
