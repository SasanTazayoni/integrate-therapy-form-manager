import { useRef, useState } from "react";
import { submitFormWithToken, type SubmitFormParams } from "../utils/submitFormWithToken";

export default function useSubmitWithToken() {
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  const submit = async (params: SubmitFormParams) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    try {
      await submitFormWithToken(params);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return { submitting, submit };
}
