type BurnsItem = {
  id: string;
  category: string;
  text: string;
  options: { value: 0 | 1 | 2 | 3; text: string }[];
};

type Props = {
  item: BurnsItem;
  answers: Record<string, number>;
  handleChange: (id: string, value: number | undefined) => void;
  missingIds: string[];
};

const BurnsQuestions = ({ item, answers, handleChange, missingIds }: Props) => {
  const isMissing = missingIds.includes(item.id);
  const selectedValue = answers[item.id];

  return (
    <fieldset className={`question ${isMissing ? "missing" : ""}`}>
      <legend className="question-title">{`${item.id}: ${item.text}`}</legend>
      <div className="options">
        {item.options.map((option) => {
          const inputId = `${item.id}-${option.value}`;
          const name = item.id;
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
                type="radio"
                name={name}
                value={option.value.toString()}
                checked={selectedValue?.toString() === option.value.toString()}
                onChange={(event) => handleChange(item.id, Number(event.target.value))}
                className="option-input"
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
};

export default BurnsQuestions;
