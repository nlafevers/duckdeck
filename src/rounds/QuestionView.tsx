import { useEffect, useRef, useState } from 'react';
import type { Crop, Taxon } from '../content/schema';
import { traits as allTraits, type Traits } from '../content/traits';
import type { DeckPhoto } from '../game/deck';
import { streakStart } from '../progress/journal';
import {
  gradeResponse,
  isCorrect,
  isPartlyRight,
  knowsSpecies,
  limitsOf,
  listAskedParts,
  sumPoints,
  type AnsweredQuestion,
  type Question,
} from '../game/question';
import { CardPhoto } from '../game/CardPhoto';
import { Comparison } from './Comparison';
import { Countdown } from '../game/Countdown';
import { describePoints } from '../game/describe-points';
import { FieldMarks } from './FieldMarks';
import { PhotoCredit } from '../game/PhotoCredit';
import { describeBird, traitTopics } from '../game/trait-texts';
import { TraitQuestions } from '../game/TraitQuestions';
import { TypedAnswer, type TypedSpecies } from '../game/TypedAnswer';

interface QuestionViewProps {
  question: Question;
  /** Every bird in the collection, to judge typed names. */
  names: readonly Taxon[];
  isLast: boolean;
  /** Right answers in a row for this species, including the answer to this question. */
  streak: number;
  /**
   * Finds a photo to show beside this one when the player took it for another bird. Null in the
   * challenges, which name the bird after a miss, but do not teach the difference (D-056).
   */
  findComparison: ((question: Question, chosen: string) => DeckPhoto | null) | null;
  onAnswer: (answered: AnsweredQuestion, responseMs: number) => void;
  onNext: () => void;
}

/** What the player answered about the species. Without a taxon, they did not know. */
type Naming = Pick<TypedSpecies, 'note' | 'hints'> & {
  taxon: Taxon | null;
  typed: string | null;
};

/** The crop that shows the bird the largest. */
function closestCrop({ cards }: DeckPhoto): Crop | null {
  const sizeOf = (crop: Crop | null) => (crop ? crop.width * crop.height : 1);
  const [closest] = cards.map(({ crop }) => crop).sort((a, b) => sizeOf(a) - sizeOf(b));
  return closest ?? null;
}

const unknown: Naming = { taxon: null, typed: null, note: null, hints: [] };

function describeResult(answered: AnsweredQuestion, ranOut: boolean): string {
  if (isCorrect(answered)) return 'Correct!';
  if (ranOut) return 'Time is up.';
  if (isPartlyRight(answered)) return 'Partly right.';
  return answered.parts.some(({ outcome }) => outcome === 'wrong') ? 'Not quite.' : 'Now you know.';
}

/** What the player said, or null when they knew nothing or everything. */
function describeResponse(answered: AnsweredQuestion): string | null {
  const { species, traits } = answered.response;
  if (isCorrect(answered)) return null;
  return describeBird(species?.commonName ?? null, traits, answered.question.taxon);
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
  findComparison,
  onAnswer,
  onNext,
}: QuestionViewProps) {
  const { card, source, taxon, choices, parts } = question;
  const { photo } = source;
  const expected = Object.fromEntries(
    parts.map((part) => [part.asked.subject, part.expected]),
  ) as Traits;
  const way = parts[0]?.asked.way;
  const [shownAt, setShownAt] = useState<number | null>(null);
  /** The answer about the species, once the player has given one. */
  const [naming, setNaming] = useState<Naming | null>(null);
  /** What the player has said so far about the sex, age, and plumage. */
  const [chosenTraits, setChosenTraits] = useState<Traits>({});
  const [answered, setAnswered] = useState<AnsweredQuestion | null>(null);
  const [ranOut, setRanOut] = useState(false);
  const { answerMs, photoMs } = limitsOf(question);
  const listAskedTraits = (species: Taxon | null) =>
    allTraits.filter((trait) =>
      listAskedParts(question, species).some((part) => part.asked.subject === trait),
    );
  /** Without the form, because asking about it tells which species the bird can be. */
  const announced = listAskedTraits(null);
  const asksForm = expected.form !== undefined;
  /** What the player still has to answer once they named the species. */
  const asked = naming ? listAskedTraits(naming.taxon) : announced;
  /** Whether a flush is over. */
  const [isGone, setIsGone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    headingRef.current?.focus();
    // This button stays at the bottom of the screen, so the feedback starts at the top.
    if (answered) nextRef.current?.focus();
  }, [answered, naming]);

  useEffect(() => {
    if (photoMs === null || shownAt === null) return;
    const ending = setTimeout(() => {
      setIsGone(true);
    }, photoMs);
    return () => {
      clearTimeout(ending);
    };
  }, [photoMs, shownAt]);

  /** Takes an answer. `traits` is null when the player has not been asked about them yet. */
  function respond(given: Naming, traits: Traits | null) {
    if (shownAt === null || answered) return;
    setNaming(given);
    if (!traits && listAskedTraits(given.taxon).length > 0) return;
    const { taxon: species, typed, hints } = given;
    const graded = gradeResponse(
      question,
      { species, traits: traits ?? {}, typed, hints },
      species && species.id !== taxon.id ? (findComparison?.(question, species.id) ?? null) : null,
    );
    setAnswered(graded);
    onAnswer(graded, performance.now() - shownAt);
  }

  const isNaming = naming === null;
  const isAskingTraits = !isNaming && !answered;
  const points = sumPoints(answered?.parts ?? []);
  const said = answered && describeResponse(answered);
  const note = naming && describeNote(naming);
  const isMissed = answered !== null && !isCorrect(answered);
  const isTaught = isMissed && findComparison !== null;
  /** The forms that the player mixed up, of which one may not be listed. */
  const missedForms = (taxon.forms?.listed ?? []).filter(({ id }) =>
    answered?.parts.some(
      ({ asked: { subject }, outcome, expected: right, given }) =>
        subject === 'form' && outcome !== 'right' && (id === right || id === given),
    ),
  );
  /** The bird to compare with: the one that the player took this one for. */
  const chosen = isTaught && naming?.taxon?.id !== taxon.id ? naming?.taxon : null;

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        {isAskingTraits ? 'What else can you tell?' : 'What species is this?'}
      </h1>
      {announced.length > 0 && isNaming && (
        <p className="question__next">
          Then: {announced.map((trait) => traitTopics[trait]).join(', ')}
        </p>
      )}

      {answerMs !== null && shownAt !== null && !answered && (
        <Countdown
          limitMs={answerMs}
          onExpire={() => {
            setRanOut(true);
            respond(naming ?? unknown, chosenTraits);
          }}
        />
      )}
      {!chosen && (
        <>
          {isGone && !answered ? (
            <p className="photo photo--none">The bird is gone.</p>
          ) : (
            <CardPhoto
              imageUrl={photo.imageUrl}
              crop={card.crop}
              alt={answered ? taxon.commonName : 'The bird to identify'}
              onReady={() => {
                setShownAt((time) => time ?? performance.now());
              }}
              onSkip={onNext}
            />
          )}
          {photo.isNew && (
            <p className="new-photo">
              <strong>New photo.</strong> We know the species, but not yet how hard it is to
              identify.
            </p>
          )}
          <PhotoCredit photo={photo} cropped={card.crop !== null} showSource={answered !== null} />
        </>
      )}

      {isAskingTraits && (
        <>
          <p className="question__species">
            Your answer: <strong>{naming.taxon?.commonName ?? 'I don’t know'}</strong>
            {/* The question about the form gives the species away, so the answer is final. */}
            {asksForm ? (
              naming.taxon?.id === taxon.id && ', and that is right.'
            ) : (
              <>
                {' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setNaming(null);
                    setChosenTraits({});
                  }}
                >
                  Change
                </button>
              </>
            )}
          </p>
          <TraitQuestions
            taxon={taxon}
            asked={asked}
            chosen={chosenTraits}
            onChoose={setChosenTraits}
            onAnswer={(traits) => {
              respond(naming, traits);
            }}
          />
        </>
      )}
      {choices.length > 0 && !isAskingTraits && !isMissed && (
        <div className="choices" role="group" aria-label="Choices">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={answered && choice.id === taxon.id ? 'choice choice--right' : 'choice'}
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
              <strong>{describeResult(answered, ranOut)}</strong> The answer is{' '}
              {describeBird(taxon.commonName, expected, taxon)}.{said && ` You said ${said}.`}{' '}
              {points > 0 && <span className="feedback__points">+{describePoints(points)}</span>}
            </p>
            {note && <p>{note}</p>}
            {knowsSpecies(answered) && streak >= streakStart && (
              <p className="feedback__streak">Species streak: {streak} in a row!</p>
            )}
          </>
        )}
      </div>
      {answered && chosen && (
        <Comparison
          right={{ taxon, source, crop: card.crop }}
          chosen={{
            taxon: chosen,
            source: answered.comparedWith,
            crop: answered.comparedWith ? closestCrop(answered.comparedWith) : null,
          }}
        />
      )}
      {isTaught && !chosen && (
        <section className="comparison__bird" aria-label="Field marks">
          {missedForms.length === 0 && (
            <>
              <h2>Field marks: {taxon.commonName}</h2>
              <FieldMarks marks={taxon.fieldMarks} />
            </>
          )}
          {missedForms.map((form) => (
            <div key={form.id}>
              <h2>Field marks: {form.commonName}</h2>
              <FieldMarks marks={form.fieldMarks} />
            </div>
          ))}
        </section>
      )}
      {answered && (
        <div className="sticky-bar">
          <button type="button" className="button" ref={nextRef} onClick={onNext}>
            {isLast ? 'See results' : 'Next card'}
          </button>
        </div>
      )}
    </>
  );
}
