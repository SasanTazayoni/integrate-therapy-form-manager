type BecksQuestionsProps = {
  item: {
    id: number;
    prompt: string;
    options: { value: number; text: string }[];
  };
  answers: Record<number, number>;
  handleChange: (id: number, value: number | undefined) => void;
  missingIds: number[];
};

export default function BecksQuestions({
  item,
  answers,
  handleChange,
  missingIds,
}: BecksQuestionsProps) {
  const isMissing = missingIds.includes(item.id);
  const selectedValue = answers[item.id];

  return (
    <fieldset className={`question ${isMissing ? "missing" : ""}`}>
      <legend className="question-title">{item.prompt}</legend>
      <div className="options">
        {item.options.map((option) => {
          const inputId = `q${item.id}-${option.value}`;
          const name = `q${item.id}`;
          const isChecked = selectedValue === option.value;

          return (
            <div
              className="option"
              key={option.value}
              onContextMenu={(event) => {
                event.preventDefault();
                if (isChecked) {
                  handleChange(item.id, undefined);
                }
              }}
            >
              <input
                id={inputId}
                className="option-input"
                type="radio"
                name={name}
                value={option.value.toString()}
                checked={selectedValue?.toString() === option.value.toString()}
                onChange={(event) => handleChange(item.id, Number(event.target.value))}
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
