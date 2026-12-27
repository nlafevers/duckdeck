import { useEffect, useRef, useState } from 'react';
import { loadDailyRound, troubleOf, type AccountTrouble } from '../account/service';
import type { Taxon } from '../content/schema';
import { namedBird, toDailyAnswers, type DailyProgress } from '../daily/play';
import { dailyLength, type DailyRound } from '../daily/protocol';
import { useBoard } from '../daily/use-board';
import { namedSpecies } from '../game/attempt';
import { modeNames } from '../game/mode-names';
import type { SavedDaily } from '../storage/saved-daily';
import { troubleTexts } from './account-texts';
import { describePoints } from './describe-points';
import { Leaderboard } from './Leaderboard';

interface DailyScreenProps {
  /** The player's day. */
  date: string;
  /** The challenge of this day, once it has been loaded. */
  daily: SavedDaily | null;
  progress: DailyProgress | null;
  /** Whether the app has all of the photos. */
  isPlayable: boolean;
  /** Every bird in the collection. */
  birds: readonly Taxon[];
  /** Of the player's account, or null without one. */
  session: string | null;
  /** Whether some answers could not be saved on the device. */
  saveFailed: boolean;
  onLoaded: (round: DailyRound) => void;
  onSent: (name: string | null) => void;
  onPlay: () => void;
  onAccount: () => void;
  onDone: () => void;
}

/** The challenge of the day: what it is, how the player did, and the leaderboard (D-103). */
export function DailyScreen({
  date,
  daily,
  progress,
  isPlayable,
  birds,
  session,
  saveFailed,
  onLoaded,
  onSent,
  onPlay,
  onAccount,
  onDone,
}: DailyScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const [trouble, setTrouble] = useState<AccountTrouble | null>(null);
  const [tries, setTries] = useState(0);
  const isMissing = daily === null;
  const load = useRef(onLoaded);
  useEffect(() => {
    load.current = onLoaded;
  });
  useEffect(() => {
    if (!isMissing) return;
    let isCurrent = true;
    loadDailyRound(date).then(
      (round) => {
        if (isCurrent) load.current(round);
      },
      (error: unknown) => {
        if (isCurrent) setTrouble(troubleOf(error));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [date, isMissing, tries]);

  const isDone = progress?.isDone === true;
  const control = useBoard({
    date,
    session,
    answers: daily && isDone ? toDailyAnswers(daily.round, progress) : null,
    sentAs: daily?.sentAs ?? null,
    onSent,
  });
  const nameOf = (id: string) => birds.find((bird) => bird.id === id)?.commonName ?? id;

  function renderRound() {
    if (trouble && !daily) {
      return (
        <div role="alert">
          <p className="notice">
            {trouble === 'unreachable'
              ? 'The daily challenge needs a connection. Check yours, and try again.'
              : troubleTexts[trouble]}
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setTrouble(null);
              setTries(tries + 1);
            }}
          >
            Try again
          </button>
        </div>
      );
    }
    if (!daily || !progress) return <p>Loading…</p>;
    if (isDone) {
      return (
        <section className="panel" aria-labelledby="daily-result">
          <h2 id="daily-result">Your result</h2>
          <p className="summary__score">
            {progress.right} of {dailyLength} correct
          </p>
          <p>
            <strong>+{describePoints(progress.points)}</strong>, which also count in{' '}
            {modeNames['id-challenge']}
          </p>
          <ol className="daily__birds">
            {progress.answers.map((attempt) => {
              if (!attempt) return null;
              const said = namedBird(attempt);
              return (
                <li key={attempt.id}>
                  {nameOf(attempt.taxon)}:{' '}
                  {namedSpecies(attempt)
                    ? 'right'
                    : said === null
                      ? 'you did not know'
                      : `you said ${nameOf(said)}`}
                </li>
              );
            })}
          </ol>
          <p>
            {progress.right < dailyLength &&
              `The birds you missed come up for review in ${modeNames.learning}. `}
            There is a new challenge every day.
          </p>
        </section>
      );
    }
    if (!isPlayable) {
      return (
        <p className="notice" role="alert">
          This version of DuckDeck does not have all of today’s photos. Close it everywhere and open
          it again to update.
        </p>
      );
    }
    return (
      <button type="button" className="button" onClick={onPlay}>
        {progress.answered === 0
          ? 'Start the challenge'
          : `Go on with card ${String(progress.answered + 1)}`}
      </button>
    );
  }

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        Daily Challenge
      </h1>
      {!isDone && (
        <p>
          Ten ducks and geese, from easy to hard, the same for everyone that day. You have 20
          seconds for each bird, and one try. Harder birds pay more points.
        </p>
      )}
      {renderRound()}
      {saveFailed && (
        <p className="notice" role="alert">
          Some of your answers could not be saved on this device.
        </p>
      )}
      <Leaderboard control={control} session={session} onAccount={onAccount} />
      <button type="button" className="button button--quiet" onClick={onDone}>
        Home
      </button>
    </main>
  );
}
