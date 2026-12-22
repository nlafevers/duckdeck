import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import { traits as allTraits, type Traits } from '../content/traits';
import { streakStart } from '../game/journal';
import {
  gradeResponse,
  isCorrect,
  isPartlyRight,
  knowsSpecies,
  sumPoints,
  type AnsweredQuestion,
  type Question,
} from '../game/question';
import { CardPhoto } from './CardPhoto';
import { describePoints } from './describe-points';
import { PhotoCredit } from './PhotoCredit';
import { describeBird, traitTexts } from './trait-texts';
import { TraitQuestions } from './TraitQuestions';
import { TypedAnswer, type TypedSpecies } from './TypedAnswer';

interface QuestionViewProps {
  question: Question;
  /** Every bird in the collection, to judge typed names. */
  names: readonly Taxon[];
  isLast: boolean;
  /** Right answers in a row for this species, including the answer to this question. */
  streak: number;
  onAnswer: (answered: AnsweredQuestion, responseMs: number) => void;
  onNext: () => void;
}

/** What the player answered about the species. Without a taxon, they did not know. */
type Naming = Pick<TypedSpecies, 'note' | 'hints'> & {
  taxon: Taxon | null;
  typed: string | null;
};

const unknown: Naming = { taxon: null, typed: null, note: null, hints: [] };

function describeResult(answered: AnsweredQuestion): string {
  if (isCorrect(answered)) return 'Correct!';
  if (isPartlyRight(answered)) return 'Partly right.';
  return answered.parts.some(({ outcome }) => outcome === 'wrong') ? 'Not quite.' : 'Now you know.';
}

/** What the player said, or null when they knew nothing or everything. */
function describeResponse(answered: AnsweredQuestion): string | null {
  const { species, traits } = answered.response;
  if (isCorrect(answered)) return null;
  return describeBird(species?.commonName ?? null, traits);
}

function describeNote({ taxon, typed, note }: Naming): string | null {
  if (!taxon || !typed || !note) return null;
  return note === 'spelling'
    ? `You typed “${typed.trim()}”. The correct name is ${taxon.commonName}.`
    : `“${typed.trim()}” is another name for ${taxon.commonName}.`;
}

/** One card: the photo, the question, and the feedback. Use a new `key` for each question. */
export function QuestionView({
  question,
  names,
  isLast,
  streak,
  onAnswer,
  onNext,
}: QuestionViewProps) {
  const { card, source, taxon, choices, parts } = question;
  const { photo } = source;
  const asked = allTraits.filter((trait) => parts.some((part) => part.asked.subject === trait));
  const expected = Object.fromEntries(
    parts.map((part) => [part.asked.subject, part.expected]),
  ) as Traits;
  const way = parts[0]?.asked.way;
  const [shownAt, setShownAt] = useState<number | null>(null);
  /** The answer about the species, once the player has given one. */
  const [naming, setNaming] = useState<Naming | null>(null);
  const [answered, setAnswered] = useState<AnsweredQuestion | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    if (answered) nextRef.current?.focus();
    else headingRef.current?.focus();
  }, [answered, naming]);

  /** Takes an answer. `traits` is null when the player has not been asked about them yet. */
  function respond(given: Naming, traits: Traits | null) {
    if (shownAt === null || answered) return;
    setNaming(given);
    if (!traits && asked.length > 0) return;
    const { taxon: species, typed, hints } = given;
    const graded = gradeResponse(question, { species, traits: traits ?? {}, typed, hints });
    setAnswered(graded);
    onAnswer(graded, performance.now() - shownAt);
  }

  function choiceClass(choice: Taxon): string {
    if (!answered) return 'choice';
    if (choice.id === taxon.id) return 'choice choice--right';
    return choice.id === answered.response.species?.id ? 'choice choice--wrong' : 'choice';
  }

  const isNaming = naming === null;
  const isAskingTraits = !isNaming && !answered;
  const points = sumPoints(answered?.parts ?? []);
  const said = answered && describeResponse(answered);
  const note = naming && describeNote(naming);

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        {isAskingTraits ? 'What else can you tell?' : 'What species is this?'}
      </h1>
      {asked.length > 0 && isNaming && (
        <p className="question__next">
          Then: {asked.map((trait) => traitTexts[trait].topic).join(', ')}
        </p>
      )}

      <CardPhoto
        imageUrl={photo.imageUrl}
        crop={card.crop}
        alt={answered ? taxon.commonName : 'The bird to identify'}
        onReady={() => {
          setShownAt((time) => time ?? performance.now());
        }}
        onSkip={onNext}
      />
      <PhotoCredit photo={photo} cropped={card.crop !== null} showSource={answered !== null} />

      {isAskingTraits && (
        <>
          <p className="question__species">
            Your answer: <strong>{naming.taxon?.commonName ?? 'I don’t know'}</strong>{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setNaming(null);
              }}
            >
              Change
            </button>
          </p>
          <TraitQuestions
            asked={asked}
            onAnswer={(traits) => {
              respond(naming, traits);
            }}
          />
        </>
      )}
      {choices.length > 0 && !isAskingTraits && (
        <div className="choices" role="group" aria-label="Choices">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={choiceClass(choice)}
              disabled={shownAt === null || answered !== null}
              onClick={() => {
                respond({ ...unknown, taxon: choice }, null);
              }}
            >
              {choice.commonName}
            </button>
          ))}
        </div>
      )}
      {choices.length === 0 && isNaming && (
        <TypedAnswer
          names={names}
          suggest={way === 'typed-with-suggestions'}
          disabled={shownAt === null}
          onAnswer={(given) => {
            respond(given, null);
          }}
        />
      )}
      {isNaming && (
        <button
          type="button"
          className="button button--quiet"
          disabled={shownAt === null}
          onClick={() => {
            respond(unknown, null);
          }}
        >
          I don’t know
        </button>
      )}

      <div className="feedback" role="status">
        {answered && (
          <>
            <p>
              <strong>{describeResult(answered)}</strong> The answer is{' '}
              {describeBird(taxon.commonName, expected)}.{said && ` You said ${said}.`}{' '}
              {points > 0 && <span className="feedback__points">+{describePoints(points)}</span>}
            </p>
            {note && <p>{note}</p>}
            {knowsSpecies(answered) && streak >= streakStart && (
              <p className="feedback__streak">Species streak: {streak} in a row!</p>
            )}
          </>
        )}
      </div>
      {answered && (
        <button type="button" className="button" ref={nextRef} onClick={onNext}>
          {isLast ? 'See results' : 'Next card'}
        </button>
      )}
    </>
  );
}
