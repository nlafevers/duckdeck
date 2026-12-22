import { useEffect, useRef } from 'react';
import type { Taxon } from '../content/schema';
import { groupNames } from '../game/group-names';
import type { Badge } from '../game/journal';
import { isCorrect, isPartlyRight, sumPoints, type AnsweredQuestion } from '../game/question';
import { describePoints } from './describe-points';

/** What a round changed for the player. */
export interface RoundRewards {
  /** Days of practice in a row. */
  streak: number;
  /** Species that the round's answers mastered. */
  mastered: Taxon[];
  badges: Badge[];
  /** Species from the round with enough right answers in a row. */
  speciesStreaks: { taxon: Taxon; streak: number }[];
}

interface SummaryScreenProps {
  answers: readonly AnsweredQuestion[];
  rewards: RoundRewards;
  /** Whether learning mode has too little left to teach with these birds. */
  outgrown: boolean;
  /** Whether some of this round's answers could not be saved on the device. */
  saveFailed: boolean;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function SummaryScreen({
  answers,
  rewards,
  outgrown,
  saveFailed,
  onPlayAgain,
  onHome,
}: SummaryScreenProps) {
  const { streak, mastered, badges, speciesStreaks } = rewards;
  const points = sumPoints(answers.flatMap(({ parts }) => parts));
  const partlyRight = answers.filter(isPartlyRight).length;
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
        <>
          <p className="summary__score">
            {answers.length - missed.length} of {answers.length} correct
          </p>
          {partlyRight > 0 && <p>{partlyRight} partly right</p>}
          <p>
            <strong>+{describePoints(points)}</strong> · {streak}-day streak
          </p>
        </>
      ) : (
        <p>You skipped every photo this time.</p>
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
      {outgrown && (
        <p className="summary__award">
          You have outgrown learning mode with these birds. Add a flyway or a pack in the settings
          for more to learn.
        </p>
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
