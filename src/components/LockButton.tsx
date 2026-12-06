import { KeyRound } from "lucide-react";
import { lockSession } from "../api/authSession";

export default function LockButton() {
  return (
    <div className="fixed top-4 right-4 z-40">
      <button
        type="button"
        onClick={lockSession}
        className="border-button border-button--blue w-10 h-10 inline-flex items-center justify-center rounded shadow-sm"
        title="Lock dashboard"
        aria-label="Lock dashboard"
        data-testid="lock-dashboard-button"
      >
        <KeyRound className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
}
