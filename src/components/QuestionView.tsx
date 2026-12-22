import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import { traits as allTraits, type Traits } from '../content/traits';
import { streakStart } from '../game/journal';
import { isCorrect, knowsSpecies, type AnsweredQuestion, type Question } from '../game/question';
import { CardPhoto } from './CardPhoto';
import { Countdown } from './Countdown';
import { PhotoCredit } from './PhotoCredit';
import { describeBird, traitTexts } from './trait-texts';
import { TraitQuestions } from './TraitQuestions';
import { TypedAnswer } from './TypedAnswer';

interface QuestionViewProps {
  question: Question;
  isLast: boolean;
  /** Right answers in a row for this species, including the answer to this question. */
  streak: number;
  onAnswer: (answered: AnsweredQuestion, responseMs: number) => void;
  onNext: () => void;
}

interface Result {
  answered: AnsweredQuestion;
  ranOut: boolean;
}

function describeResult({ answered, ranOut }: Result): string {
  if (isCorrect(answered)) return 'Correct!';
  if (ranOut) return 'Time is up.';
  if (knowsSpecies(answered)) return 'Right species, but not quite.';
  return answered.answer ? 'Not quite.' : 'Not this time.';
}

/** One card: the photo, the question, and the feedback. Use a new `key` for each question. */
export function QuestionView({ question, isLast, streak, onAnswer, onNext }: QuestionViewProps) {
  const { card, photo, taxon, traits, choices, format, names, timeLimitMs } = question;
  const asked = allTraits.filter((trait) => traits[trait] !== undefined);
  const [shownAt, setShownAt] = useState<number | null>(null);
  /** The species, while the player still has to answer about traits. */
  const [species, setSpecies] = useState<Taxon | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    if (result) nextRef.current?.focus();
    else headingRef.current?.focus();
  }, [result, species]);

  /** Takes an answer. `answerTraits` is null when the player has not been asked about traits yet. */
  function respond(answer: Taxon | null, answerTraits: Traits | null, ranOut = false) {
    if (shownAt === null || result) return;
    if (answer && !answerTraits && asked.length > 0) {
      setSpecies(answer);
      return;
    }
    const answered = { question, answer, traits: answerTraits ?? {} };
    setResult({ answered, ranOut });
    onAnswer(answered, performance.now() - shownAt);
  }

  function choiceClass(choice: Taxon): string {
    if (!result) return 'choice';
    if (choice.id === taxon.id) return 'choice choice--right';
    return choice.id === result.answered.answer?.id ? 'choice choice--wrong' : 'choice';
  }

  const isAskingTraits = species !== null && !result;

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        {isAskingTraits ? 'What else can you tell?' : 'What species is this?'}
      </h1>
      {asked.length > 0 && !isAskingTraits && !result && (
        <p className="question__next">
          Then: {asked.map((trait) => traitTexts[trait].topic).join(', ')}
        </p>
      )}

      <CardPhoto
        imageUrl={photo.imageUrl}
        crop={card.crop}
        alt={result ? taxon.commonName : 'The bird to identify'}
        onReady={() => {
          setShownAt((time) => time ?? performance.now());
        }}
        onSkip={onNext}
      />
      <PhotoCredit photo={photo} cropped={card.crop !== null} showSource={result !== null} />
      {timeLimitMs !== null && shownAt !== null && !result && (
        <Countdown
          limitMs={timeLimitMs}
          onExpire={() => {
            respond(species, {}, true);
          }}
        />
      )}

      {isAskingTraits && (
        <>
          <p className="question__species">
            Your answer: <strong>{species.commonName}</strong>{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setSpecies(null);
              }}
            >
              Change
            </button>
          </p>
          <TraitQuestions
            asked={asked}
            onAnswer={(answerTraits) => {
              respond(species, answerTraits);
            }}
          />
        </>
      )}
      {format === 'choice' && !isAskingTraits && (
        <div className="choices" role="group" aria-label="Choices">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={choiceClass(choice)}
              disabled={shownAt === null || result !== null}
              onClick={() => {
                respond(choice, null);
              }}
            >
              {choice.commonName}
            </button>
          ))}
        </div>
      )}
      {format === 'typed' && !isAskingTraits && !result && (
        <TypedAnswer
          names={names}
          disabled={shownAt === null}
          onAnswer={(answer) => {
            respond(answer, null);
          }}
        />
      )}

      <div className="feedback" role="status">
        {result && (
          <p>
            <strong>{describeResult(result)}</strong> The answer is{' '}
            {describeBird(taxon.commonName, traits)}.
            {result.answered.answer &&
              !isCorrect(result.answered) &&
              ` You chose ${describeBird(result.answered.answer.commonName, result.answered.traits)}.`}
            {knowsSpecies(result.answered) && streak >= streakStart && (
              <span className="feedback__streak"> Species streak: {streak} in a row!</span>
            )}
          </p>
        )}
      </div>
      {result && (
        <button type="button" className="button" ref={nextRef} onClick={onNext}>
          {isLast ? 'See results' : 'Next card'}
        </button>
      )}
    </>
  );
}
