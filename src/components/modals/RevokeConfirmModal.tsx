import { useRef, useEffect } from "react";
import Modal from "../Modal";
import Button from "../Button";

type Props = {
  onConfirm: () => void;
  onCancel: () => void;
  closing: boolean;
  onCloseFinished: () => void;
  busy?: boolean;
};

export default function RevokeConfirmModal({
  onConfirm,
  onCancel,
  closing,
  onCloseFinished,
  busy = false,
}: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);

  function handleConfirm() {
    onConfirm();
  }

  function handleCancel() {
    if (!busy) onCancel();
  }

  return (
    <Modal
      closing={closing}
      onCloseFinished={onCloseFinished}
      ariaLabelledBy="revoke-title"
      ariaDescribedBy="revoke-desc"
      role="dialog"
      onOverlayClick={handleCancel}
    >
      <div>
        <h2 ref={headingRef} tabIndex={-1} id="revoke-title" className="text-xl font-bold mb-4">
          Confirm Revoke
        </h2>

        <p id="revoke-desc" className="mb-4">
          This action will deactivate the form sent to the client. Are you sure
          you want to revoke it?
        </p>

        <div className="flex justify-center">
          <Button
            variant="danger"
            data-testid="revoke-confirm-button"
            onClick={handleConfirm}
            loading={busy}
          >
            Revoke
          </Button>
          <Button onClick={handleCancel} disabled={busy}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}
