import { useEffect, useReducer, useState, useRef } from "react";
import { validateFormToken, updateClientInfo } from "../api/formsFrontend";
import ClientInfoModal from "./modals/ClientInfoModal";
import InvalidTokenModal from "./modals/InvalidTokenModal";
import {
  clientInfoReducer,
  modalInitialState,
} from "../utils/clientInfoReducer";
import { FORM_TITLES, type FormType } from "../constants/formTypes";
import setErrorTimers from "../utils/startErrorFadeTimers";
import { questionnaireFormReducer } from "../utils/questionnaireFormReducer";
import { Loader2 } from "lucide-react";
import PageTitle from "./PageTitle";

const DEFAULT_INVALID_MSG =
  "This form is not available. Please contact your therapist to receive a new form.";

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
      2500,
      3000,
      errorFadeTimer,
      errorClearTimer
    );
  };

  const populateClientInfoModal = (client: { name?: string; dob?: string }) => {
    modalDispatch({ type: "SET_NAME", payload: client.name || "" });
    modalDispatch({ type: "SET_DOB", payload: client.dob || "" });
    setShowModal(true);
  };

  useEffect(() => {
    let active = true;

    if (!token) {
      dispatch({ type: "INVALID", payload: DEFAULT_INVALID_MSG });
      return () => {
        active = false;
      };
    }

    validateFormToken(token)
      .then(({ ok, data }) => {
        if (!active) return;

        if (!ok || !data) throw new Error(data?.error || DEFAULT_INVALID_MSG);
        if (!(data.valid && data.questionnaire === questionnaire)) {
          throw new Error(data.message || DEFAULT_INVALID_MSG);
        }

        const missingName = !data.client?.name?.trim();
        const missingDob = !data.client?.dob;

        if (missingName || missingDob) {
          populateClientInfoModal(data.client);
        }

        dispatch({ type: "VALID" });
      })
      .catch((error) => {
        if (!active) return;
        dispatch({
          type: "INVALID",
          payload: error.message || DEFAULT_INVALID_MSG,
        });
      });

    return () => {
      active = false;
    };
  }, [token, questionnaire]);

  const handleClientInfoSubmit = async () => {
    clearTimers();

    const trimmedName = modalState.name.trim();
    const hasName = trimmedName.length > 0;
    const hasDob = !!modalState.dob;
    let errorMessage = "";

    if (!hasName && !hasDob) errorMessage = "Inputs cannot be empty";
    else if (!hasName) errorMessage = "Please enter your full name";
    else if (!hasDob) errorMessage = "Please enter your date of birth";

    if (errorMessage) {
      showModalError(errorMessage);
      return;
    }

    const { ok, error } = await updateClientInfo({
      token: token!,
      name: trimmedName,
      dob: modalState.dob,
    });

    if (!ok) {
      showModalError(error || "Failed to update info");
      return;
    }

    setClosing(true);
    setTimeout(() => {
      setShowModal(false);
      setClosing(false);
    }, 500);
  };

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

  if (state.status === "error") {
    return (
      <>
        {pageTitle}
        <InvalidTokenModal />
      </>
    );
  }

  return (
    <div className="relative min-h-screen">
      {pageTitle}
      <div className={showModal ? "blurred" : ""}>
        <div className="outer-container">
          <div className="flex flex-col items-center justify-center mb-4 text-center">
            <div className="flex items-center justify-center gap-3 mb-2">
              <h1 className="title">{FORM_TITLES[questionnaire]}</h1>
            </div>
          </div>

          <form onSubmit={onSubmit}>
            <input type="hidden" name="token" value={token} />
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
