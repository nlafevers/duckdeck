import { useId, useState } from 'react';
import type { Taxon } from '../content/schema';
import { findNames } from '../game/names';

/** More buttons than this would push the photo off a phone screen. */
const maxSuggestions = 4;

interface TypedAnswerProps {
  names: readonly Taxon[];
  disabled: boolean;
  /** Called with null when the player does not know. */
  onAnswer: (answer: Taxon | null) => void;
}

/** Lets the player type a species name and pick it from the names that match. */
export function TypedAnswer({ names, disabled, onAnswer }: TypedAnswerProps) {
  const [text, setText] = useState('');
  const id = useId();
  const matches = findNames(names, text);
  const suggestions = matches.slice(0, maxSuggestions);

  function hint(): string {
    if (text.trim().length < 2) return 'Type part of the name, and then pick the species.';
    if (matches.length === 0) return 'No species matches. Check the spelling.';
    if (matches.length > maxSuggestions) {
      return `${String(matches.length)} species match. Keep typing to see them all.`;
    }
    return matches.length === 1 ? '1 species matches.' : `${String(matches.length)} species match.`;
  }

  return (
    <form
      className="typed"
      onSubmit={(event) => {
        event.preventDefault();
        const [only] = matches;
        if (!disabled && only && matches.length === 1) onAnswer(only);
      }}
    >
      <div className="typed__entry">
        <label htmlFor={id}>Species name</label>
        <input
          id={id}
          className="typed__input"
          type="text"
          value={text}
          disabled={disabled}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <button
          type="button"
          className="button button--quiet"
          disabled={disabled}
          onClick={() => {
            onAnswer(null);
          }}
        >
          I don’t know
        </button>
      </div>
      {/* Shown above the text box, where a phone's keyboard does not cover it. */}
      <div className="typed__suggestions">
        <p id={`${id}-hint`} className="typed__hint" aria-live="polite">
          {hint()}
        </p>
        <div className="choices" role="group" aria-label="Matching species">
          {suggestions.map((taxon) => (
            <button
              key={taxon.id}
              type="button"
              className="choice"
              onClick={() => {
                onAnswer(taxon);
              }}
            >
              {taxon.commonName}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
