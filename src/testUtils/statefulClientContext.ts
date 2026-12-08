import { useState, type SetStateAction } from "react";
import type { ClientContextType } from "../context/ClientContext";

function useSpiedState<T>(initial: T, spy: (value: T) => void) {
  const [value, setValue] = useState(initial);
  const setSpiedValue = (next: SetStateAction<T>) =>
    setValue((previous) => {
      const resolved = next instanceof Function ? next(previous) : next;
      spy(resolved);
      return resolved;
    });
  return [value, setSpiedValue] as const;
}

export function useStatefulClientContext(base: ClientContextType): ClientContextType {
  const [email, setEmail] = useSpiedState(base.email, base.setEmail);
  const [clientFormsStatus, setClientFormsStatus] = useSpiedState(
    base.clientFormsStatus,
    base.setClientFormsStatus
  );
  return { email, setEmail, clientFormsStatus, setClientFormsStatus };
}

export const statefulClientContext = (base: ClientContextType) => {
  const useMockedClientContext = () => useStatefulClientContext(base);
  return useMockedClientContext;
};
