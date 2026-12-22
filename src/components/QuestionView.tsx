import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import { streakStart } from '../game/journal';
import type { Question } from '../game/question';
import { CardPhoto } from './CardPhoto';
import { Countdown } from './Countdown';
import { PhotoCredit } from './PhotoCredit';
import { TypedAnswer } from './TypedAnswer';

interface QuestionViewProps {
  question: Question;
  isLast: boolean;
  /** Right answers in a row for this species, including the answer to this question. */
  streak: number;
  /** Called with null when the player does not know, or runs out of time. */
  onAnswer: (answer: Taxon | null, responseMs: number) => void;
  onNext: () => void;
}

interface Result {
  answer: Taxon | null;
  ranOut: boolean;
}

function describeResult({ answer, ranOut }: Result, taxon: Taxon): string {
  if (answer?.id === taxon.id) return 'Correct!';
  if (answer) return 'Not quite.';
  return ranOut ? 'Time is up.' : 'Not this time.';
}

/** One card: the photo, the choices, and the feedback. Use a new `key` for each question. */
export function QuestionView({ question, isLast, streak, onAnswer, onNext }: QuestionViewProps) {
  const { card, photo, taxon, choices, format, names, timeLimitMs } = question;
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    if (result) nextRef.current?.focus();
    else headingRef.current?.focus();
  }, [result]);

  function give(answer: Taxon | null, ranOut = false) {
    if (shownAt === null || result) return;
    setResult({ answer, ranOut });
    onAnswer(answer, performance.now() - shownAt);
  }

  function choiceClass(choice: Taxon): string {
    if (!result) return 'choice';
    if (choice.id === taxon.id) return 'choice choice--right';
    return choice.id === result.answer?.id ? 'choice choice--wrong' : 'choice';
  }

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        What species is this?
      </h1>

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
            give(null, true);
          }}
        />
      )}

      {format === 'choice' && (
        <div className="choices" role="group" aria-label="Choices">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={choiceClass(choice)}
              disabled={shownAt === null || result !== null}
              onClick={() => {
                give(choice);
              }}
            >
              {choice.commonName}
            </button>
          ))}
        </div>
      )}
      {format === 'typed' && !result && (
        <TypedAnswer names={names} disabled={shownAt === null} onAnswer={give} />
      )}

      <div className="feedback" role="status">
        {result && (
          <p>
            <strong>{describeResult(result, taxon)}</strong> The answer is {taxon.commonName}.
            {result.answer &&
              result.answer.id !== taxon.id &&
              ` You chose ${result.answer.commonName}.`}
            {result.answer?.id === taxon.id && streak >= streakStart && (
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
