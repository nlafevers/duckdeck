import type { Taxon } from '../content/schema';
import type { Trait, Traits } from '../content/traits';
import { describeTrait } from './trait-texts';

interface TraitQuestionsProps {
  /** The species in the photo. */
  taxon: Taxon;
  /** The traits to ask about, in order. */
  asked: readonly Trait[];
  chosen: Traits;
  onChoose: (traits: Traits) => void;
  /** Called without the traits that the player does not know. */
  onAnswer: (traits: Traits) => void;
}

/**
 * Asks about traits of the bird. The last answer finishes; the others can change until then. A
 * player who does not know can finish at any time.
 */
export function TraitQuestions({ taxon, asked, chosen, onChoose, onAnswer }: TraitQuestionsProps) {
  return (
    <div className="traits">
      {asked
        .map((trait) => ({ trait, ...describeTrait(trait, taxon) }))
        .map(({ trait, question, options }) => (
          <div key={trait} className="traits__row" role="group" aria-label={question}>
            <p>{question}</p>
            {options.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className="choice traits__option"
                aria-pressed={chosen[trait] === value}
                onClick={() => {
                  const updated = { ...chosen, [trait]: value };
                  onChoose(updated);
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
