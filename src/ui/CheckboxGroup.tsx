import { useId } from 'react';

interface CheckboxGroupProps {
  legend: string;
  hint: string;
  options: readonly { id: string; name: string; description?: string }[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
}

/** A set of checkboxes in which at least one always stays selected. */
export function CheckboxGroup({ legend, hint, options, selected, onChange }: CheckboxGroupProps) {
  const id = useId();
  return (
    <fieldset className="checkboxes" aria-describedby={`${id}-hint`}>
      <legend>{legend}</legend>
      <p id={`${id}-hint`} className="checkboxes__hint">
        {hint}
      </p>
      {options.map((option) => {
        const checked = selected.includes(option.id);
        const descriptionId = `${id}-${option.id}`;
        return (
          <div key={option.id} className="checkboxes__option">
            <label>
              <input
                type="checkbox"
                checked={checked}
                disabled={checked && selected.length === 1}
                aria-describedby={option.description ? descriptionId : undefined}
                onChange={() => {
                  onChange(
                    checked
                      ? selected.filter((other) => other !== option.id)
                      : [...selected, option.id],
                  );
                }}
              />
              {option.name}
            </label>
            {option.description && (
              <p id={descriptionId} className="checkboxes__description">
                {option.description}
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
