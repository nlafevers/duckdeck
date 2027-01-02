import { useState } from 'react';
import type { BoardControl } from './use-board';
import { troubleTexts } from '../account/account-texts';
import { NamePicker } from './NamePicker';
import { RankingTable } from './RankingTable';

interface LeaderboardProps {
  control: BoardControl;
  /** Of the player's account, or null without one. */
  session: string | null;
  onAccount: () => void;
}

/** The rankings of the daily challenge, and joining and leaving them (D-104). */
export function Leaderboard({ control, session, onAccount }: LeaderboardProps) {
  const { board, trouble, busy, retry, join, leave } = control;
  const [isPicking, setIsPicking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const name = board?.name ?? null;

  function renderMembership() {
    if (!board) return null;
    if (session === null) {
      return (
        <>
          <p>To be on the leaderboard, you need an account. It is free and has no name in it.</p>
          <button type="button" className="button button--quiet" onClick={onAccount}>
            Account
          </button>
        </>
      );
    }
    if (isPicking) {
      return (
        <NamePicker
          session={session}
          busy={busy}
          action={name === null ? 'Join the leaderboard' : 'Take this name'}
          onPick={(picked) => {
            void join(picked).then((joined) => {
              if (joined) setIsPicking(false);
            });
          }}
          onCancel={() => {
            setIsPicking(false);
          }}
        />
      );
    }
    const pick = () => {
      setIsPicking(true);
    };
    if (name === null) {
      return (
        <button type="button" className="button button--quiet" onClick={pick}>
          Join the leaderboard
        </button>
      );
    }
    if (isLeaving) {
      return (
        <>
          <p>This deletes your name and all of your scores from the leaderboard.</p>
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                void leave().then(() => {
                  setIsLeaving(false);
                });
              }}
            >
              Leave and delete
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => {
                setIsLeaving(false);
              }}
            >
              Stay
            </button>
          </div>
        </>
      );
    }
    return (
      <>
        <p>
          You are <strong>{name}</strong>.
        </p>
        <div className="actions">
          <button type="button" className="link-button" disabled={busy} onClick={pick}>
            Choose another name
          </button>
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={() => {
              setIsLeaving(true);
            }}
          >
            Leave the leaderboard
          </button>
        </div>
      </>
    );
  }

  return (
    <section className="panel" aria-labelledby="leaderboard">
      <h2 id="leaderboard">Leaderboard</h2>
      {board && (
        <>
          <RankingTable title="This week" ranking={board.week} name={name} />
          <RankingTable title="This month" ranking={board.month} name={name} />
        </>
      )}
      {!board && !trouble && <p>Loading…</p>}
      {trouble && (
        <div role="alert">
          <p className="notice">
            {trouble === 'unreachable'
              ? 'The leaderboard cannot be reached right now.'
              : trouble === 'unknown'
                ? 'You are no longer signed in on this device. Open “Account” to sign in again.'
                : troubleTexts[trouble]}
          </p>
          <div className="actions">
            <button
              type="button"
              className="button button--quiet"
              disabled={busy}
              onClick={() => {
                void retry();
              }}
            >
              Try again
            </button>
            {(trouble === 'agreement' || trouble === 'unknown') && (
              <button type="button" className="button button--quiet" onClick={onAccount}>
                Account
              </button>
            )}
          </div>
        </div>
      )}
      {renderMembership()}
    </section>
  );
}
