import type { Stats } from '../game/stats';

interface HomeScreenProps {
  status: 'loading' | 'ready' | 'failed';
  /** What rounds draw from, such as "All flyways". */
  selection: string;
  /** Whether the selection has enough birds for a round. */
  playable: boolean;
  hasUnverified: boolean;
  stats: Stats;
  /** Days of practice in a row. */
  streak: number;
  onStart: () => void;
  onJournal: () => void;
  onSettings: () => void;
  onRetry: () => void;
}

export function HomeScreen({
  status,
  selection,
  playable,
  hasUnverified,
  stats,
  streak,
  onStart,
  onJournal,
  onSettings,
  onRetry,
}: HomeScreenProps) {
  const { progress, xp } = stats;
  return (
    <main className="screen home">
      <h1 className="home__title">DuckDeck</h1>
      <p className="home__tagline">
        Practice waterfowl identification with real photos, from close-up drakes to distant flocks.
      </p>
      {status === 'ready' && (
        <p className="home__rating">
          Your rating <strong>{Math.round(progress.player.overall.rating)}</strong>
        </p>
      )}
      {status === 'failed' ? (
        <div role="alert">
          <p>The photo pack could not be loaded. Check your connection.</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="button home__start"
          disabled={status === 'loading' || !playable}
          onClick={onStart}
        >
          {status === 'loading' ? 'Loading…' : 'Start round'}
        </button>
      )}
      {status === 'ready' && (
        <>
          <p>
            {playable
              ? selection
              : 'Your settings leave too few birds for a round. Turn on another flyway or pack, or play shorter rounds.'}
          </p>
          {xp > 0 && (
            <p className="home__rewards">
              {xp.toLocaleString('en-US')} XP
              {streak > 0 && ` · ${String(streak)}-day streak`}
            </p>
          )}
          <div className="actions">
            <button type="button" className="button button--quiet" onClick={onJournal}>
              Field journal
            </button>
            <button type="button" className="button button--quiet" onClick={onSettings}>
              Settings
            </button>
          </div>
        </>
      )}
      {hasUnverified && (
        <p className="home__status">
          Early preview: the species, sex, age, and plumage of these birds have not been checked by
          an expert yet, so some answers may be wrong.
        </p>
      )}
    </main>
  );
}
