import { useId } from 'react';
import { mostBirds } from '../game/bag-limits';

interface LimitFieldProps {
  label: string;
  /** What only screen readers need to tell fields with the same label apart. */
  context?: string;
  note?: string | undefined;
  /** Null shows an empty field. */
  limit: number | null;
  onChange: (limit: number | null) => void;
  /** Only for limits that the player added. */
  onRemove?: (() => void) | undefined;
}

/** A row of the table of bag limits: how many birds of a kind a hunter may take in a day. */
export function LimitField({ label, context, note, limit, onChange, onRemove }: LimitFieldProps) {
  const id = useId();
  return (
    <div className="limit">
      <label htmlFor={id}>
        {label}
        {context && <span className="visually-hidden"> {context}</span>}
      </label>
      {onRemove && (
        <button type="button" className="link-button" onClick={onRemove}>
          Remove<span className="visually-hidden"> the limit for {label}</span>
        </button>
      )}
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={mostBirds}
        step={1}
        value={limit ?? ''}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={({ target }) => {
          if (target.value === '') {
            // A browser also reports an empty value for letters. Those stay in the field.
            if (!target.validity.badInput) onChange(null);
            return;
          }
          const entered = Math.trunc(Number(target.value));
          onChange(Math.min(mostBirds, Math.max(0, entered)));
        }}
      />
      {note && (
        <p id={`${id}-note`} className="limit__note">
          {note}
        </p>
      )}
    </div>
  );
}
