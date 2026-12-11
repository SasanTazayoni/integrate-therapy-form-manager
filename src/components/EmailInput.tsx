import { Loader2 } from "lucide-react";

type Props = {
  id?: string;
  email: string;
  setEmail: (email: string) => void;
  successMessage?: string;
  error: string;
  warning?: string;
  setError: (error: string) => void;
  showAddClientPrompt?: boolean;
  setShowAddClientPrompt: (show: boolean) => void;
  onConfirmAddClient?: () => void;
  loading: boolean;
};

export default function EmailInput({
  id = "client-email",
  email,
  setEmail,
  successMessage,
  error,
  warning,
  setError,
  showAddClientPrompt = false,
  setShowAddClientPrompt,
  onConfirmAddClient,
  loading,
}: Props) {
  const statusId = `${id}-status`;

  return (
    <>
      <input
        id={id}
        type="email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setError("");
          setShowAddClientPrompt(false);
        }}
        placeholder="Enter client email"
        aria-describedby={statusId}
        aria-invalid={error ? true : undefined}
        data-testid="email-input"
        className={`w-full md:w-96 p-2 border rounded mb-2 ${
          error && !email ? "missing" : ""
        }`}
      />

      <div
        id={statusId}
        aria-live="polite"
        className="min-h-10 text-center text-sm font-bold"
      >
        {loading && !error && !warning && !successMessage && (
          <div className="text-blue-600 flex justify-center items-center gap-2">
            <Loader2 className="animate-spin h-5 w-5" aria-hidden="true" />
            <span>Loading...</span>
          </div>
        )}

        {error && (
          <p data-testid="error-message" className="text-red-600 inline">
            {error}
          </p>
        )}

        {!error && warning && (
          <p data-testid="warning-message" className="text-amber-700 inline">
            {warning}
          </p>
        )}

        {!error && !warning && successMessage && (
          <p
            data-testid="success-message"
            className="text-green-600 inline mb-4"
          >
            {successMessage}
          </p>
        )}

        {!loading && showAddClientPrompt && onConfirmAddClient && (
          <button
            onClick={onConfirmAddClient}
            className="border-button ml-3 w-7 h-7 inline-flex items-center justify-center rounded shadow-sm"
            title="Add client"
            aria-label="Add client"
            data-testid="add-client-button"
          >
            ✓
          </button>
        )}
      </div>
    </>
  );
}
