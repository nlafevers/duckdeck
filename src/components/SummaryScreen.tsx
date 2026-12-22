import { useEffect, useRef } from 'react';
import type { Taxon } from '../content/schema';
import { groupNames } from '../game/group-names';
import type { Badge } from '../game/journal';
import { isCorrect, type AnsweredQuestion } from '../game/question';

/** What a round changed for the player. */
export interface RoundRewards {
  xp: number;
  /** Days of practice in a row. */
  streak: number;
  /** The player's rating after the round, and how much the round changed it. */
  rating: number;
  ratingChange: number;
  /** Species that the round's answers mastered. */
  mastered: Taxon[];
  badges: Badge[];
  /** Species from the round with enough right answers in a row. */
  speciesStreaks: { taxon: Taxon; streak: number }[];
}

interface SummaryScreenProps {
  answers: readonly AnsweredQuestion[];
  rewards: RoundRewards;
  /** Whether some of this round's answers could not be saved on the device. */
  saveFailed: boolean;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function SummaryScreen({
  answers,
  rewards,
  saveFailed,
  onPlayAgain,
  onHome,
}: SummaryScreenProps) {
  const { xp, streak, rating, ratingChange, mastered, badges, speciesStreaks } = rewards;
  const averageDifficulty = Math.round(
    answers.reduce((sum, { question }) => sum + question.difficulty, 0) / answers.length,
  );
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
      {answers.length > 0 && (
        <p>
          Your rating: <strong>{rating}</strong> ({ratingChange < 0 ? '−' : '+'}
          {Math.abs(ratingChange)}). These cards averaged {averageDifficulty}.
        </p>
      )}
      {xp > 0 && (
        <p>
          +{xp} XP · {streak}-day streak
        </p>
      )}
      {mastered.length > 0 && (
        <p className="summary__award">
          Species mastered:{' '}
          <strong>{mastered.map(({ commonName }) => commonName).join(', ')}</strong>
        </p>
      )}
      {badges.map(({ id, group, flyway }) => (
        <p key={id} className="summary__award">
          Badge earned:{' '}
          <strong>
            {groupNames[group]}, {flyway.name}
          </strong>
        </p>
      ))}
      {speciesStreaks.length > 0 && (
        <p className="summary__award">
          Species streaks:{' '}
          <strong>
            {speciesStreaks
              .map(({ taxon, streak: inARow }) => `${taxon.commonName} ${String(inARow)}`)
              .join(', ')}
          </strong>
        </p>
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
