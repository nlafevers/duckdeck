import { useState } from 'react';
import type { Trait, Traits } from '../content/traits';
import { traitTexts } from './trait-texts';

interface TraitQuestionsProps {
  /** The traits to ask about, in order. */
  asked: readonly Trait[];
  /** Called without the traits that the player does not know. */
  onAnswer: (traits: Traits) => void;
}

/**
 * Asks about traits of the bird. The last answer finishes; the others can change until then. A
 * player who does not know can finish at any time.
 */
export function TraitQuestions({ asked, onAnswer }: TraitQuestionsProps) {
  const [chosen, setChosen] = useState<Traits>({});

  return (
    <div className="traits">
      {asked.map((trait) => (
        <div
          key={trait}
          className="traits__row"
          role="group"
          aria-label={traitTexts[trait].question}
        >
          <p>{traitTexts[trait].question}</p>
          {traitTexts[trait].options.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className="choice traits__option"
              aria-pressed={chosen[trait] === value}
              onClick={() => {
                const updated = { ...chosen, [trait]: value };
                setChosen(updated);
                if (asked.every((other) => updated[other] !== undefined)) onAnswer(updated);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ))}
      <button
        type="button"
        className="button button--quiet"
        onClick={() => {
          onAnswer(chosen);
        }}
      >
        {Object.keys(chosen).length > 0 ? 'I don’t know the rest' : 'I don’t know'}
      </button>
    </div>
  );
}
