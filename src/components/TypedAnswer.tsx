import { useId, useState } from 'react';
import type { Taxon } from '../content/schema';
import { matchName, suggestName, type NameMatch } from '../game/names';
import type { Hint } from '../game/question';

export interface TypedSpecies {
  taxon: Taxon;
  /** Exactly what the player typed. */
  typed: string;
  /** Why to show the standard name, or null when the player typed all or part of it. */
  note: 'other-name' | 'spelling' | null;
  hints: Hint[];
}

interface TypedAnswerProps {
  /** Every bird in the collection. */
  names: readonly Taxon[];
  /** Whether to suggest a name once the letters fit a single bird. */
  suggest: boolean;
  /** What the button says. */
  submitLabel?: string;
  disabled: boolean;
  onAnswer: (answer: TypedSpecies) => void;
}

function describeProblem(match: NameMatch | null, text: string): string {
  if (match?.kind === 'none') return `No bird fits “${text}”. Try another name or spelling.`;
  if (match?.kind === 'vague') return `Many birds fit “${text}”. Type more of the name.`;
  if (match?.kind === 'several') return `More than one bird fits “${text}”. Which one is it?`;
  return 'Hunters’ names and small spelling mistakes are fine.';
}

/** Lets the player type a name, and asks again when it does not fit exactly one bird (D-044). */
export function TypedAnswer({
  names,
  suggest,
  submitLabel = 'Answer',
  disabled,
  onAnswer,
}: TypedAnswerProps) {
  const [text, setText] = useState('');
  /** What the answer fits, when that is not a single bird. */
  const [problem, setProblem] = useState<NameMatch | null>(null);
  const id = useId();
  const typed = text.trim();
  const suggestion = suggest ? suggestName(names, text) : null;

  function submit() {
    if (disabled || typed === '') return;
    const match = matchName(names, text);
    if (match.kind === 'one') {
      onAnswer({ taxon: match.taxon, typed: text, note: match.note, hints: [] });
    } else if (match.kind !== 'several' && suggestion) {
      onAnswer({ taxon: suggestion, typed: text, note: null, hints: ['suggestion'] });
    } else {
      setProblem(match);
    }
  }

  function optionsFor(taxa: readonly Taxon[], label: string, hint: Hint) {
    return (
      <div className="choices" role="group" aria-label={label}>
        {taxa.map((taxon) => (
          <button
            key={taxon.id}
            type="button"
            className="choice"
            onClick={() => {
              onAnswer({ taxon, typed: text, note: null, hints: [hint] });
            }}
          >
            {taxon.commonName}
          </button>
        ))}
      </div>
    );
  }

  return (
    <form
      className="typed"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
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
            setProblem(null);
          }}
        />
        <button type="submit" className="button" disabled={disabled || typed === ''}>
          {submitLabel}
        </button>
      </div>
      {/* Shown above the text box, where a phone's keyboard does not cover it. */}
      <div className="typed__suggestions">
        <p id={`${id}-hint`} className="typed__hint" aria-live="polite">
          {describeProblem(problem, typed)}
        </p>
        {problem?.kind === 'several'
          ? optionsFor(problem.taxa, 'Which bird', 'which-one')
          : suggestion && optionsFor([suggestion], 'Suggested name', 'suggestion')}
      </div>
    </form>
  );
}
