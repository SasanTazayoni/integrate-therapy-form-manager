import { forwardRef, memo, useId } from "react";
import { QUESTIONNAIRE_ERROR_ID } from "../constants/elementIds";

export type NumberQuestionnaire = "YSQ" | "SMI";

export type NumberItem = {
  id: number;
  prompt: string;
  category: string;
};

const LAYOUT: Record<
  NumberQuestionnaire,
  { row: string; number: string; prompt: string; showCategory: boolean }
> = {
  YSQ: {
    row: "flex items-center gap-4 p-2 border-b border-gray-300",
    number: "ysq-question-number",
    prompt: "ysq-question flex-1",
    showCategory: true,
  },
  SMI: {
    row: "smi-question flex items-center gap-3 md:gap-4 p-2 border-b border-gray-300 text-sm md:text-base",
    number: "smi-question-number",
    prompt: "flex-1",
    showCategory: false,
  },
};

const parseAnswer = (text: string): number | undefined | null => {
  if (text === "") return undefined;
  const value = parseInt(text, 10);
  return value >= 1 && value <= 6 ? value : null;
};

type NumberQuestionProps = {
  questionnaire: NumberQuestionnaire;
  item: NumberItem;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  showError?: boolean;
  onArrowUp?: () => void;
  onArrowDown?: () => void;
};

const NumberQuestion = memo(forwardRef<HTMLInputElement, NumberQuestionProps>(
  ({ questionnaire, item, value, onChange, showError = false, onArrowUp, onArrowDown }, ref) => {
    const id = useId();
    const numberId = `${id}-number`;
    const promptId = `${id}-prompt`;
    const layout = LAYOUT[questionnaire];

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
      <div className={layout.row}>
        <div
          id={numberId}
          className={`${layout.number} w-10 h-10 flex items-center justify-center border rounded bg-gray-100 font-semibold text-gray-400`}
        >
          <span className="sr-only">Question </span>
          {item.id}
        </div>

        <input
          ref={ref}
          data-testid={`input-${item.id}`}
          type="number"
          aria-labelledby={`${numberId} ${promptId}`}
          aria-invalid={showError || undefined}
          aria-describedby={showError ? QUESTIONNAIRE_ERROR_ID : undefined}
          min={1}
          max={6}
          value={value ?? ""}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const answer = parseAnswer(event.target.value);
            if (answer !== null) onChange(answer);
          }}
          onKeyDown={handleKeyDown}
          className={`small-square-input w-10 h-10 text-center rounded font-bold focus:outline-none ${
            showError ? "error" : ""
          }`}
        />

        <div id={promptId} className={layout.prompt}>
          {item.prompt}
        </div>

        {layout.showCategory && (
          <div className="ysq-schema-code w-12 text-sm text-center text-gray-400">{item.category}</div>
        )}
      </div>
    );
  }
));

export default NumberQuestion;
