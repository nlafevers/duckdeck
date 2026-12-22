import { useEffect, useRef, useState } from 'react';
import type { Taxon } from '../content/schema';
import type { Question } from '../game/round';
import { CardPhoto } from './CardPhoto';
import { PhotoCredit } from './PhotoCredit';

interface QuestionViewProps {
  question: Question;
  isLast: boolean;
  onAnswer: (answer: Taxon, responseMs: number) => void;
  onNext: () => void;
}

/** One card: the photo, the choices, and the feedback. Use a new `key` for each question. */
export function QuestionView({ question, isLast, onAnswer, onNext }: QuestionViewProps) {
  const { card, photo, taxon, choices } = question;
  const [shownAt, setShownAt] = useState<number | null>(null);
  const [answer, setAnswer] = useState<Taxon | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Moving the focus keeps screen readers and small screens at the part that just changed.
  useEffect(() => {
    if (answer) nextRef.current?.focus();
    else headingRef.current?.focus();
  }, [answer]);

  const correct = answer?.id === taxon.id;

  function choiceClass(choice: Taxon): string {
    if (!answer) return 'choice';
    if (choice.id === taxon.id) return 'choice choice--right';
    return choice.id === answer.id ? 'choice choice--wrong' : 'choice';
  }

  return (
    <>
      <h1 className="question__title" ref={headingRef} tabIndex={-1}>
        What species is this?
      </h1>

      <CardPhoto
        imageUrl={photo.imageUrl}
        crop={card.crop}
        alt={answer ? taxon.commonName : 'The bird to identify'}
        onReady={() => {
          setShownAt((time) => time ?? performance.now());
        }}
        onSkip={onNext}
      />
      <PhotoCredit photo={photo} cropped={card.crop !== null} showSource={answer !== null} />

      <div className="choices" role="group" aria-label="Choices">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className={choiceClass(choice)}
            disabled={shownAt === null || answer !== null}
            onClick={() => {
              if (shownAt === null) return;
              setAnswer(choice);
              onAnswer(choice, performance.now() - shownAt);
            }}
          >
            {choice.commonName}
          </button>
        ))}
      </div>

      <div className="feedback" role="status">
        {answer && (
          <p>
            <strong>{correct ? 'Correct!' : 'Not quite.'}</strong> The answer is {taxon.commonName}.
            {!correct && ` You chose ${answer.commonName}.`}
          </p>
        )}
      </div>
      {answer && (
        <button type="button" className="button" ref={nextRef} onClick={onNext}>
          {isLast ? 'See results' : 'Next card'}
        </button>
      )}
    </>
  );
}
