import { QUESTIONNAIRE_ERROR_ID } from "../constants/elementIds";

type ChoiceQuestionProps<Id extends string | number> = {
  id: Id;
  title: string;
  options: readonly { value: number; text: string }[];
  answer: number | undefined;
  missing: boolean;
  onChange: (id: Id, value: number | undefined) => void;
};

export default function ChoiceQuestion<Id extends string | number>({
  id,
  title,
  options,
  answer,
  missing,
  onChange,
}: ChoiceQuestionProps<Id>) {
  const titleId = `q${id}-title`;

  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={titleId}
      aria-invalid={missing || undefined}
      aria-describedby={missing ? QUESTIONNAIRE_ERROR_ID : undefined}
      className={`question ${missing ? "missing" : ""}`}
    >
      <legend id={titleId} className="question-title">
        {title}
      </legend>
      <div className="options">
        {options.map((option) => {
          const inputId = `q${id}-${option.value}`;
          const isChecked = answer === option.value;

          return (
            <div
              className="option"
              key={option.value}
              onContextMenu={(event) => {
                event.preventDefault();
                if (isChecked) onChange(id, undefined);
              }}
            >
              <input
                id={inputId}
                className="option-input"
                type="radio"
                name={`q${id}`}
                value={option.value.toString()}
                checked={isChecked}
                onChange={(event) => onChange(id, Number(event.target.value))}
                onClick={() => {
                  if (isChecked) onChange(id, undefined);
                }}
                onKeyUp={(event) => {
                  if (event.key === " " && isChecked) {
                    event.preventDefault();
                    onChange(id, undefined);
                  }
                }}
              />
              <label htmlFor={inputId} className="option-label">
                <span className="badge">{option.value}</span>
                <span>{option.text}</span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
