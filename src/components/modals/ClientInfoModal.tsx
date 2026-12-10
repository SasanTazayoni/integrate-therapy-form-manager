import Modal from "../../components/Modal";
import Button from "../Button";
import { MAX_NAME_LENGTH } from "../../../backend/data/clientLimits";

type Props = {
  name: string;
  dob: string;
  error: string;
  errorFading: boolean;
  closing: boolean;
  onNameChange: (value: string) => void;
  onDobChange: (value: string) => void;
  onSubmit: () => void;
  onClear?: () => void;
  onCloseFinished?: () => void;
};

export default function ClientInfoModal({
  name,
  dob,
  error,
  errorFading,
  closing,
  onNameChange,
  onDobChange,
  onSubmit,
  onClear,
  onCloseFinished,
}: Props) {
  function handleNameChange(event: React.ChangeEvent<HTMLInputElement>) {
    onNameChange(event.target.value);
  }

  function handleDobChange(event: React.ChangeEvent<HTMLInputElement>) {
    onDobChange(event.target.value);
  }

  function handleClear() {
    if (onClear) return onClear();
    onNameChange("");
    onDobChange("");
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Modal
      ariaLabelledBy="client-info-title"
      closing={closing}
      onCloseFinished={onCloseFinished}
      role="dialog"
      data-testid="client-info-modal"
    >
      <h2 id="client-info-title" className="text-xl font-bold mb-4 sm:mb-2">
        Your information
      </h2>

      <form onSubmit={handleSubmit} className="space-y-2">
        <div>
          <label htmlFor="name" className="block font-medium text-left ml-1">
            Full Name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            maxLength={MAX_NAME_LENGTH}
            aria-invalid={error ? true : undefined}
            aria-describedby="client-info-error"
            value={name}
            onChange={handleNameChange}
            className="w-full p-2 border rounded"
          />
        </div>

        <div>
          <label htmlFor="dob" className="block font-medium text-left ml-1">
            Date of Birth
          </label>
          <input
            id="dob"
            type="date"
            autoComplete="bday"
            aria-invalid={error ? true : undefined}
            aria-describedby="client-info-error"
            value={dob}
            onChange={handleDobChange}
            className="w-full p-2 border rounded"
          />
        </div>

        <p
          id="client-info-error"
          className={`mt-2 text-red-600 font-bold text-center transition-opacity duration-500 ${
            error && !errorFading ? "opacity-100" : "opacity-0"
          }`}
          aria-live="polite"
        >
          {error ? error : <span aria-hidden="true">&nbsp;</span>}
        </p>

        <div className="flex justify-center mt-2">
          <Button type="submit">Submit</Button>
          <Button type="button" variant="danger" onClick={handleClear}>
            Clear
          </Button>
        </div>
      </form>
    </Modal>
  );
}
