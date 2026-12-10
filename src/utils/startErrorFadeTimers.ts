import type { RefObject, Dispatch } from "react";

export function clearTimeouts(...timerRefs: RefObject<number | null>[]) {
  for (const timerRef of timerRefs) {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }
}

export default function setErrorTimers<ActionType extends { type: string }>(
  dispatch: Dispatch<ActionType>,
  fadeOutAction: ActionType["type"],
  clearAction: ActionType["type"],
  fadeOutDelay: number,
  clearDelay: number,
  fadeTimerRef: RefObject<number | null>,
  clearTimerRef: RefObject<number | null>
) {
  clearTimeouts(fadeTimerRef, clearTimerRef);

  fadeTimerRef.current = window.setTimeout(() => {
    dispatch({ type: fadeOutAction } as ActionType);
    fadeTimerRef.current = null;
  }, fadeOutDelay);

  clearTimerRef.current = window.setTimeout(() => {
    dispatch({ type: clearAction } as ActionType);
    clearTimerRef.current = null;
  }, clearDelay);
}
