import { useId } from 'react';

interface NumberFieldProps {
  /** Shown beside the number. */
  label: string;
  /** What the number is about, for screen readers, such as "Mallard". */
  about: string;
  value: number;
  onChange: (value: number) => void;
}

const most = 99;

/** A small whole number that can be typed, or changed with buttons that are easy to hit. */
export function NumberField({ label, about, value, onChange }: NumberFieldProps) {
  const id = useId();
  const name = `${about}: ${label.toLowerCase()}`;
  const change = (next: number) => {
    onChange(Math.min(most, Math.max(0, next)));
  };
  return (
    <div className="number">
      <label htmlFor={id}>{label}</label>
      <button
        type="button"
        className="number__button"
        aria-label={`One less, ${name}`}
        disabled={value === 0}
        onClick={() => {
          change(value - 1);
        }}
      >
        −
      </button>
      <input
        id={id}
        type="text"
        aria-label={`${about}: ${label}`}
        inputMode="numeric"
        autoComplete="off"
        value={value === 0 ? '' : value}
        placeholder="0"
        onChange={({ target }) => {
          change(Number(target.value.replaceAll(/\D/g, '')));
        }}
      />
      <button
        type="button"
        className="number__button"
        aria-label={`One more, ${name}`}
        disabled={value === most}
        onClick={() => {
          change(value + 1);
        }}
      >
        +
      </button>
    </div>
  );
}
