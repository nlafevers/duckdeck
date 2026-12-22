import { useEffect, useRef } from 'react';
import { isCorrect, type AnsweredQuestion } from '../game/round';

interface SummaryScreenProps {
  answers: readonly AnsweredQuestion[];
  /** Whether some of this round's answers could not be saved on the device. */
  saveFailed: boolean;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function SummaryScreen({ answers, saveFailed, onPlayAgain, onHome }: SummaryScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const missed = answers.filter((answered) => !isCorrect(answered));
  const toReview = [...new Set(missed.map(({ question }) => question.taxon.commonName))].sort();

  return (
    <main className="screen summary">
      <h1 ref={headingRef} tabIndex={-1}>
        Round complete
      </h1>
      {answers.length > 0 ? (
        <p className="summary__score">
          {answers.length - missed.length} of {answers.length} correct
        </p>
      ) : (
        <p>You skipped every photo this time.</p>
      )}
      {toReview.length > 0 && (
        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Species to review</h2>
          <ul className="summary__review">
            {toReview.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      )}
      {saveFailed && (
        <p className="notice" role="alert">
          Your answers could not be saved on this device. Private browsing or full storage can cause
          this.
        </p>
      )}
      <div className="actions">
        <button type="button" className="button" onClick={onPlayAgain}>
          Play again
        </button>
        <button type="button" className="button button--quiet" onClick={onHome}>
          Home
        </button>
      </div>
    </main>
  );
}
