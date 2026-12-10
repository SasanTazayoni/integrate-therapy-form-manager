import React, { useReducer, useRef, useEffect, useState } from "react";
import AdminLoginModal from "./modals/AdminLoginModal";
import { authReducer, AuthState } from "../utils/authReducer";
import setErrorTimers from "../utils/startErrorFadeTimers";
import { formatWaitTime } from "../utils/formatWaitTime";
import { login } from "../api/authFrontend";
import {
  expireSession,
  getToken,
  getTokenExpiry,
  hasValidSession,
  SESSION_EXPIRED_EVENT,
  SESSION_EXPIRED_MESSAGE,
  SESSION_LOCKED_EVENT,
} from "../api/authSession";
import {
  ERROR_FADE_END_MS,
  ERROR_FADE_START_MS,
  MODAL_CLOSE_DURATION_MS,
} from "../constants/timings";

const initialState: AuthState = {
  username: "",
  password: "",
  authenticated: false,
  error: "",
  closing: false,
  errorFading: false,
};

const MAX_TIMEOUT_MS = 2_147_483_647;

type Props = {
  children: React.ReactNode;
  lockedPage: "dashboard" | "summary";
};

export default function ProtectedAccess({ children, lockedPage }: Props) {
  const [state, dispatch] = useReducer(authReducer, initialState, (initialAuthState) => ({
    ...initialAuthState,
    authenticated: hasValidSession(),
  }));

  const fadeOutTimeoutRef = useRef<number | null>(null);
  const clearErrorTimeoutRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    return () => {
      if (fadeOutTimeoutRef.current) clearTimeout(fadeOutTimeoutRef.current);
      if (clearErrorTimeoutRef.current)
        clearTimeout(clearErrorTimeoutRef.current);
      if (countdownIntervalRef.current)
        clearInterval(countdownIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    const onExpired = () =>
      dispatch({ type: "LOCK", payload: SESSION_EXPIRED_MESSAGE });
    const onLocked = () => dispatch({ type: "LOCK", payload: "" });
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener(SESSION_LOCKED_EVENT, onLocked);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener(SESSION_LOCKED_EVENT, onLocked);
    };
  }, []);

  useEffect(() => {
    if (!state.authenticated) return;
    const token = getToken();
    const expiry = token ? getTokenExpiry(token) : null;
    if (expiry === null) return;
    const timer = window.setTimeout(
      expireSession,
      Math.min(Math.max(expiry - Date.now(), 0), MAX_TIMEOUT_MS)
    );
    return () => clearTimeout(timer);
  }, [state.authenticated]);

  const handleUsernameChange = (value: string) =>
    dispatch({ type: "SET_USERNAME", payload: value });
  const handlePasswordChange = (value: string) =>
    dispatch({ type: "SET_PASSWORD", payload: value });
  const handleClearForm = () => dispatch({ type: "CLEAR_FORM" });

  const handleSubmit = async () => {
    const result = await login(state.username.trim(), state.password);

    if (result.ok) {
      if (fadeOutTimeoutRef.current) {
        clearTimeout(fadeOutTimeoutRef.current);
        fadeOutTimeoutRef.current = null;
      }
      if (clearErrorTimeoutRef.current) {
        clearTimeout(clearErrorTimeoutRef.current);
        clearErrorTimeoutRef.current = null;
      }

      dispatch({ type: "BEGIN_MODAL_CLOSE" });

      fadeOutTimeoutRef.current = window.setTimeout(() => {
        dispatch({ type: "LOGIN_SUCCESS" });
      }, MODAL_CLOSE_DURATION_MS);
    } else if (result.retryAfter) {
      if (fadeOutTimeoutRef.current) {
        clearTimeout(fadeOutTimeoutRef.current);
        fadeOutTimeoutRef.current = null;
      }
      if (clearErrorTimeoutRef.current) {
        clearTimeout(clearErrorTimeoutRef.current);
        clearErrorTimeoutRef.current = null;
      }
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      setCountdown(result.retryAfter);
      dispatch({ type: "SET_ERROR", payload: result.error });
      countdownIntervalRef.current = window.setInterval(() => {
        setCountdown((previous) => {
          if (previous <= 1) {
            clearInterval(countdownIntervalRef.current!);
            countdownIntervalRef.current = null;
            dispatch({ type: "CLEAR_ERROR" });
            return 0;
          }
          return previous - 1;
        });
      }, 1000);
    } else {
      dispatch({ type: "SET_ERROR", payload: result.error });

      setErrorTimers(
        dispatch,
        "BEGIN_ERROR_FADE_OUT",
        "CLEAR_ERROR",
        ERROR_FADE_START_MS,
        ERROR_FADE_END_MS,
        fadeOutTimeoutRef,
        clearErrorTimeoutRef
      );
    }
  };

  const lockedImageBase = `${import.meta.env.BASE_URL}locked-${lockedPage}`;

  return (
    <div className="relative min-h-screen">
      {state.authenticated ? (
        children
      ) : (
        <picture>
          <source
            media="(max-width: 640px)"
            srcSet={`${lockedImageBase}-mobile.webp`}
          />
          <source
            media="(max-width: 1023px)"
            srcSet={`${lockedImageBase}-tablet.webp`}
          />
          <img
            src={`${lockedImageBase}-desktop.webp`}
            alt=""
            className="locked-background"
            draggable="false"
            data-testid="locked-background"
          />
        </picture>
      )}

      {!state.authenticated && (
        <AdminLoginModal
          username={state.username}
          password={state.password}
          error={
            countdown > 0
              ? `Too many incorrect attempts, please wait ${formatWaitTime(countdown)}`
              : state.error
          }
          closing={state.closing}
          errorFading={state.errorFading}
          onUsernameChange={handleUsernameChange}
          onPasswordChange={handlePasswordChange}
          onSubmit={handleSubmit}
          onClear={handleClearForm}
        />
      )}
    </div>
  );
}
