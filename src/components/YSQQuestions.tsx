import { forwardRef, useId } from "react";

type YSQQuestionsProps = {
  item: {
    id: number;
    prompt: string;
    category: string;
  };
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  showError?: boolean;
  onArrowUp?: () => void;
  onArrowDown?: () => void;
};

const YSQQuestions = forwardRef<HTMLInputElement, YSQQuestionsProps>(
  (
    { item, value, onChange, showError = false, onArrowUp, onArrowDown },
    ref
  ) => {
    const id = useId();
    const numberId = `${id}-number`;
    const promptId = `${id}-prompt`;

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        onArrowDown?.();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        onArrowUp?.();
      }
    };

    return (
      <div className="flex items-center gap-4 p-2 border-b border-gray-300">
        <div
          id={numberId}
          className="ysq-question-number w-10 h-10 flex items-center justify-center border rounded bg-gray-100 font-semibold text-gray-400"
        >
          <span className="sr-only">Question </span>
          {item.id}
        </div>

        <input
          ref={ref}
          type="number"
          aria-labelledby={`${numberId} ${promptId}`}
          aria-invalid={showError || undefined}
          min={1}
          max={6}
          value={value ?? ""}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "") onChange(undefined);
            else {
              const parsedValue = parseInt(value, 10);
              if (!isNaN(parsedValue) && parsedValue >= 1 && parsedValue <= 6) onChange(parsedValue);
            }
          }}
          onKeyDown={handleKeyDown}
          className={`small-square-input w-10 h-10 text-center rounded font-bold focus:outline-none ${
            showError ? "error" : ""
          }`}
        />

        <div id={promptId} className="ysq-question flex-1">
          {item.prompt}
        </div>

        <div className="ysq-schema-code w-12 text-sm text-center text-gray-400">
          {item.category}
        </div>
      </div>
    );
  }
);

export default YSQQuestions;
