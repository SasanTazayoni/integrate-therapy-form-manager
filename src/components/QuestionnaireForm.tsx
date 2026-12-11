import { useEffect, useReducer, useState, useRef } from "react";
import { validateFormToken, updateClientInfo } from "../api/formsFrontend";
import ClientInfoModal from "./modals/ClientInfoModal";
import InvalidTokenModal from "./modals/InvalidTokenModal";
import {
  clientInfoReducer,
  modalInitialState,
} from "../utils/clientInfoReducer";
import { FORM_TITLES, type FormType } from "../../backend/data/formTypes";
import setErrorTimers from "../utils/startErrorFadeTimers";
import { questionnaireFormReducer } from "../utils/questionnaireFormReducer";
import { Loader2 } from "lucide-react";
import PageTitle from "./PageTitle";
import {
  ERROR_FADE_END_MS,
  ERROR_FADE_START_MS,
  MODAL_CLOSE_DURATION_MS,
} from "../constants/timings";
import { EMPTY_CLIENT_DETAILS_MESSAGE, MISSING_NAME_MESSAGE, MISSING_DOB_MESSAGE, DETAILS_ALREADY_SAVED_NOTICE } from "../constants/messages";

type QuestionnaireFormProps = {
  questionnaire: FormType;
  token?: string;
  children: React.ReactNode;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
};

export default function QuestionnaireForm({
  questionnaire,
  children,
  token,
  onSubmit,
}: QuestionnaireFormProps) {
  const [state, dispatch] = useReducer(questionnaireFormReducer, {
    status: "loading",
  });
  const [modalState, modalDispatch] = useReducer(
    clientInfoReducer,
    modalInitialState
  );
  const [showModal, setShowModal] = useState(false);
  const [closing, setClosing] = useState(false);
  const [detailsAlreadySaved, setDetailsAlreadySaved] = useState(false);
  const errorFadeTimer = useRef<number | null>(null);
  const errorClearTimer = useRef<number | null>(null);

  const clearTimers = () => {
    if (errorFadeTimer.current != null) {
      clearTimeout(errorFadeTimer.current);
      errorFadeTimer.current = null;
    }
    if (errorClearTimer.current != null) {
      clearTimeout(errorClearTimer.current);
      errorClearTimer.current = null;
    }
  };

  const showModalError = (message: string) => {
    modalDispatch({ type: "SET_ERROR", payload: message });
    setErrorTimers(
      modalDispatch,
      "BEGIN_ERROR_FADE_OUT",
      "CLEAR_ERROR",
      ERROR_FADE_START_MS,
      ERROR_FADE_END_MS,
      errorFadeTimer,
      errorClearTimer
    );
  };

  const populateClientInfoModal = (client: { name: string | null; dob: string | null }) => {
    modalDispatch({ type: "SET_NAME", payload: client.name || "" });
    modalDispatch({ type: "SET_DOB", payload: client.dob || "" });
    setShowModal(true);
  };

  useEffect(() => {
    let active = true;

    if (!token) {
      dispatch({ type: "INVALID" });
      return () => {
        active = false;
      };
    }

    validateFormToken(token).then((result) => {
      if (!active) return;

      if (!result.ok || result.data.questionnaire !== questionnaire) {
        dispatch({ type: "INVALID" });
        return;
      }

      const { client } = result.data;
      if (!client.name?.trim() || !client.dob) {
        populateClientInfoModal(client);
      }

      dispatch({ type: "VALID" });
    });

    return () => {
      active = false;
    };
  }, [token, questionnaire]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  const pageTitle = <PageTitle title={FORM_TITLES[questionnaire]} />;

  if (state.status === "loading") {
    return (
      <div
        className="flex justify-center items-center min-h-screen"
        role="status"
        aria-busy="true"
      >
        {pageTitle}
        <span className="sr-only">Loading form…</span>
        <Loader2 className="animate-spin text-blue-600" size={120} aria-hidden="true" />
      </div>
    );
  }

  if (state.status === "error" || !token) {
    return (
      <>
        {pageTitle}
        <InvalidTokenModal />
      </>
    );
  }

  const handleClientInfoSubmit = async () => {
    clearTimers();

    const trimmedName = modalState.name.trim();
    const hasName = trimmedName.length > 0;
    const hasDob = !!modalState.dob;
    let errorMessage = "";

    if (!hasName && !hasDob) errorMessage = EMPTY_CLIENT_DETAILS_MESSAGE;
    else if (!hasName) errorMessage = MISSING_NAME_MESSAGE;
    else if (!hasDob) errorMessage = MISSING_DOB_MESSAGE;

    if (errorMessage) {
      showModalError(errorMessage);
      return;
    }

    const result = await updateClientInfo({
      token,
      name: trimmedName,
      dob: modalState.dob,
    });

    if (!result.ok && result.code === "DETAILS_ALREADY_SAVED") {
      setDetailsAlreadySaved(true);
    } else if (!result.ok) {
      showModalError(result.error);
      return;
    }

    setClosing(true);
    setTimeout(() => {
      setShowModal(false);
      setClosing(false);
    }, MODAL_CLOSE_DURATION_MS);
  };

  return (
    <div className="relative min-h-screen">
      {pageTitle}
      <div className={showModal ? "blurred" : ""}>
        <div className="outer-container">
          <div className="flex flex-col items-center justify-center mb-4 text-center">
            <div className="flex items-center justify-center gap-3 mb-2">
              <h1 className="title">{FORM_TITLES[questionnaire]}</h1>
            </div>
            {detailsAlreadySaved && (
              <p role="status" className="text-gray-600">
                {DETAILS_ALREADY_SAVED_NOTICE}
              </p>
            )}
          </div>

          <form onSubmit={onSubmit}>
            {children}
          </form>
        </div>
      </div>

      {showModal && (
        <ClientInfoModal
          name={modalState.name}
          dob={modalState.dob}
          error={modalState.error}
          errorFading={modalState.errorFading}
          closing={closing}
          onNameChange={(value) =>
            modalDispatch({ type: "SET_NAME", payload: value })
          }
          onDobChange={(value) =>
            modalDispatch({ type: "SET_DOB", payload: value })
          }
          onSubmit={handleClientInfoSubmit}
        />
      )}
    </div>
  );
}
