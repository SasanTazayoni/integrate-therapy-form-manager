import { useState, type SetStateAction } from "react";
import type { ClientContextType } from "../context/ClientContext";

function useSpiedState<T>(initial: T, spy: (value: T) => void) {
  const [value, setValue] = useState(initial);
  const set = (next: SetStateAction<T>) =>
    setValue((prev) => {
      const resolved = next instanceof Function ? next(prev) : next;
      spy(resolved);
      return resolved;
    });
  return [value, set] as const;
}

export function useStatefulClientContext(base: ClientContextType): ClientContextType {
  const [email, setEmail] = useSpiedState(base.email, base.setEmail);
  const [clientFormsStatus, setClientFormsStatus] = useSpiedState(
    base.clientFormsStatus,
    base.setClientFormsStatus
  );
  const [successMessage, setSuccessMessage] = useSpiedState(
    base.successMessage,
    base.setSuccessMessage
  );
  const [error, setError] = useSpiedState(base.error, base.setError);

  return {
    email,
    setEmail,
    clientFormsStatus,
    setClientFormsStatus,
    successMessage,
    setSuccessMessage,
    error,
    setError,
  };
}

export const statefulClientContext = (base: ClientContextType) => {
  const useMockedClientContext = () => useStatefulClientContext(base);
  return useMockedClientContext;
};
