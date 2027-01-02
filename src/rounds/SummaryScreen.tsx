import { useEffect, useRef } from 'react';
import type { LookAlikeGroup, Taxon } from '../content/schema';
import type { RoundMode } from '../game/attempt';
import type { SpecialStreak } from '../challenge/challenge-awards';
import { groupNames } from '../game/group-names';
import type { Badge } from '../progress/journal';
import { modeNames } from '../game/mode-names';
import {
  isCorrect,
  isPartlyRight,
  knowsSpecies,
  sumPoints,
  type AnsweredQuestion,
} from '../game/question';
import { describePoints } from '../game/describe-points';
import { describeStreaks } from '../progress/describe-streaks';

/** What a round changed for the player. */
export interface RoundRewards {
  /** Days of play in a row, in any mode, or null to leave them out. */
  streak: number | null;
  /** Species that the round's answers mastered. */
  mastered: Taxon[];
  badges: Badge[];
  /** Look-alike groups that the player can now tell apart. */
  lookAlikeGroups: LookAlikeGroup[];
  /** Streaks for hens, drakes in eclipse, and young birds that are going on after a challenge. */
  specialStreaks: SpecialStreak[];
  /** Species from the round with enough right answers in a row. */
  speciesStreaks: { taxon: Taxon; streak: number }[];
}

interface SummaryScreenProps {
  mode: RoundMode;
  answers: readonly AnsweredQuestion[];
  rewards: RoundRewards;
  /** Whether learning mode has too little left to teach with these birds. */
  outgrown: boolean;
  /** Whether some of this round's answers could not be saved on the device. */
  saveFailed: boolean;
  onPlayAgain: () => void;
  onLearn: () => void;
  onChallenge: () => void;
  onHome: () => void;
}

export function SummaryScreen({
  mode,
  answers,
  rewards,
  outgrown,
  saveFailed,
  onPlayAgain,
  onLearn,
  onChallenge,
  onHome,
}: SummaryScreenProps) {
  const { streak, mastered, badges, lookAlikeGroups, specialStreaks, speciesStreaks } = rewards;
  const points = sumPoints(answers.flatMap(({ parts }) => parts));
  const partlyRight = answers.filter(isPartlyRight).length;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const missed = answers.filter((answered) => !isCorrect(answered));
  const isChallenge = mode === 'id-challenge';
  // A challenge sends the birds that the player could not name to learning mode (D-053).
  const toReview = isChallenge ? answers.filter((answered) => !knowsSpecies(answered)) : missed;
  const names = [...new Set(toReview.map(({ question }) => question.taxon.commonName))].sort();

  return (
    <main className="screen summary">
      <h1 ref={headingRef} tabIndex={-1}>
        {isChallenge ? 'Challenge complete' : 'Round complete'}
      </h1>
      {answers.length > 0 ? (
        <>
          <p className="summary__score">
            {answers.length - missed.length} of {answers.length} correct
          </p>
          {partlyRight > 0 && <p>{partlyRight} partly right</p>}
          <p>
            <strong>+{describePoints(points)}</strong>
            {streak !== null && ` · ${String(streak)}-day streak`}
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
      {lookAlikeGroups.map(({ id, name }) => (
        <p key={id} className="summary__award">
          Badge earned: <strong>{name}</strong>. You can tell them apart.
        </p>
      ))}
      {specialStreaks.length > 0 && (
        <p className="summary__award">
          Special streaks: <strong>{describeStreaks(specialStreaks)}</strong>
        </p>
      )}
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
      {names.length > 0 && (
        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Species to review</h2>
          {isChallenge && <p>They come up in your next rounds of {modeNames.learning}.</p>}
          <ul className="summary__review">
            {names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      )}
      {outgrown && (
        <p className="summary__award">
          You have outgrown {modeNames.learning} with these birds. Try {modeNames['id-challenge']},
          or add a flyway or a pack in the settings.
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
        {isChallenge && (
          <button type="button" className="button button--quiet" onClick={onLearn}>
            {modeNames.learning}
          </button>
        )}
        {(isChallenge || outgrown) && (
          <button type="button" className="button button--quiet" onClick={onChallenge}>
            {isChallenge ? 'Change challenge' : modeNames['id-challenge']}
          </button>
        )}
        <button type="button" className="button button--quiet" onClick={onHome}>
          Home
        </button>
      </div>
    </main>
  );
}
