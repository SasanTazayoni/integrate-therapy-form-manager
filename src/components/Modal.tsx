import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { FocusTrap } from "focus-trap-react";
import { MODAL_CLOSE_DURATION_MS } from "../constants/timings";

export const APP_ROOT_ID = "root";

let openModalCount = 0;

const setAppInert = (inert: boolean) =>
  document.getElementById(APP_ROOT_ID)?.toggleAttribute("inert", inert);

type Props = {
  children: React.ReactNode;
  closing?: boolean;
  ariaLabelledBy: string;
  ariaDescribedBy?: string;
  role?: React.AriaRole;
  onCloseFinished?: () => void;
  onOverlayClick?: () => void;
  className?: string;
};

export default function Modal({
  children,
  closing = false,
  ariaLabelledBy,
  ariaDescribedBy,
  role = "dialog",
  onCloseFinished,
  onOverlayClick,
  className,
}: Props) {
  const [visible, setVisible] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    openModalCount++;
    setAppInert(true);
    return () => {
      openModalCount--;
      if (openModalCount === 0) setAppInert(false);
    };
  }, []);

  useEffect(() => {
    if (closing) {
      const timeout = setTimeout(() => {
        onCloseFinished?.();
      }, MODAL_CLOSE_DURATION_MS);

      return () => clearTimeout(timeout);
    }
  }, [closing, onCloseFinished]);

  const overlayClass =
    visible && !closing ? "overlay fade-in" : "overlay fade-out";

  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) {
    throw new Error("Modal requires a #modal-root element in the DOM");
  }

  return ReactDOM.createPortal(
    <FocusTrap
      focusTrapOptions={{
        fallbackFocus: () => modalRef.current!,
        escapeDeactivates: false,
      }}
    >
      <div
        className={overlayClass}
        aria-hidden={false}
        onClick={() => onOverlayClick?.()}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !closing) {
            event.stopPropagation();
            onOverlayClick?.();
          }
        }}
      >
        <div
          ref={modalRef}
          tabIndex={-1}
          className={className ? `modal ${className}` : "modal"}
          role={role}
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          onClick={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </FocusTrap>,
    modalRoot
  );
}
