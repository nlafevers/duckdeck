import { useId } from 'react';

interface SelectFieldProps<T extends string | number | null> {
  label: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onChange: (value: T) => void;
}

/** A menu with its label beside it. */
export function SelectField<T extends string | number | null>({
  label,
  options,
  selected,
  onChange,
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="select">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={options.findIndex(({ value }) => value === selected)}
        onChange={(event) => {
          const option = options[Number(event.target.value)];
          if (option) onChange(option.value);
        }}
      >
        {options.map((option, index) => (
          <option key={option.label} value={index}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
