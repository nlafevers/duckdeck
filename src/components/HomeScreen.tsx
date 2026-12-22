interface HomeScreenProps {
  status: 'loading' | 'ready' | 'failed';
  /** What rounds draw from, such as "All flyways". */
  selection: string;
  /** Whether the selection has enough birds for a round. */
  playable: boolean;
  hasUnverified: boolean;
  onStart: () => void;
  onSettings: () => void;
  onRetry: () => void;
}

export function HomeScreen({
  status,
  selection,
  playable,
  hasUnverified,
  onStart,
  onSettings,
  onRetry,
}: HomeScreenProps) {
  return (
    <main className="screen home">
      <h1 className="home__title">DuckDeck</h1>
      <p className="home__tagline">
        Practice waterfowl identification with real photos, from close-up drakes to distant flocks.
      </p>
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
              : 'Your flyways and packs have too few birds for a round. Turn on another one.'}
          </p>
          <button type="button" className="button button--quiet" onClick={onSettings}>
            Flyways and packs
          </button>
        </>
      )}
      {hasUnverified && (
        <p className="home__status">
          Early preview: the species names have not been checked by an expert yet, so some may be
          wrong.
        </p>
      )}
    </main>
  );
}
