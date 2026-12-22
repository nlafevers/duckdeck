import type { PackState } from '../packs/use-pack';

interface HomeScreenProps {
  pack: PackState;
  onStart: () => void;
  onRetry: () => void;
}

export function HomeScreen({ pack, onStart, onRetry }: HomeScreenProps) {
  const hasUnverified =
    pack.status === 'ready' &&
    pack.manifest.photos.some(({ labelStatus }) => labelStatus === 'unverified');

  return (
    <main className="screen home">
      <h1 className="home__title">DuckDeck</h1>
      <p className="home__tagline">
        Practice waterfowl identification with real photos, from close-up drakes to distant flocks.
      </p>
      {pack.status === 'failed' ? (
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
          disabled={pack.status === 'loading'}
          onClick={onStart}
        >
          {pack.status === 'loading' ? 'Loading…' : 'Start round'}
        </button>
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
