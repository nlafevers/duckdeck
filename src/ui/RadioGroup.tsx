import { useId } from 'react';

interface RadioGroupProps<T extends string | number> {
  legend: string;
  hint?: string;
  options: readonly { value: T; label: string; description?: string }[];
  /** Null when nothing is selected yet. */
  selected: T | null;
  /** Shows short options beside each other. */
  inRow?: boolean;
  onChange: (value: T) => void;
}

export function RadioGroup<T extends string | number>({
  legend,
  hint,
  options,
  selected,
  inRow = false,
  onChange,
}: RadioGroupProps<T>) {
  const id = useId();
  return (
    <fieldset
      className={inRow ? 'checkboxes checkboxes--row' : 'checkboxes'}
      aria-describedby={hint ? `${id}-hint` : undefined}
    >
      <legend>{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="checkboxes__hint">
          {hint}
        </p>
      )}
      {options.map(({ value, label, description }) => {
        const descriptionId = `${id}-${String(value)}`;
        return (
          <div key={value} className="checkboxes__option">
            <label>
              <input
                type="radio"
                name={id}
                checked={value === selected}
                aria-describedby={description ? descriptionId : undefined}
                onChange={() => {
                  onChange(value);
                }}
              />
              {label}
            </label>
            {description && (
              <p id={descriptionId} className="checkboxes__description">
                {description}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
