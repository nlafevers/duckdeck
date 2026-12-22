import type { KnownBird } from '../engine/learning-round';
import { describePoints } from './describe-points';

interface HomeScreenProps {
  status: 'loading' | 'ready' | 'failed';
  /** What rounds draw from, such as "All flyways". */
  selection: string;
  /** Whether the selection has enough birds for a round. */
  playable: boolean;
  hasUnverified: boolean;
  /** Points earned in learning mode, in total. */
  points: number;
  knownBirds: readonly KnownBird[];
  /** Days of practice in a row. */
  streak: number;
  onStart: () => void;
  onJournal: () => void;
  onSettings: () => void;
  onRetry: () => void;
}

/** The field journal shows them all. */
const mostNames = 8;

function BirdList({ title, hint, names }: { title: string; hint: string; names: string[] }) {
  if (names.length === 0) return null;
  const shown = [...names].sort().slice(0, mostNames);
  const others = names.length - shown.length;
  return (
    <p className="home__birds">
      <strong>{title}</strong> ({hint}): {shown.join(', ')}
      {others > 0 && `, and ${String(others)} more`}
    </p>
  );
}

export function HomeScreen({
  status,
  selection,
  playable,
  hasUnverified,
  points,
  knownBirds,
  streak,
  onStart,
  onJournal,
  onSettings,
  onRetry,
}: HomeScreenProps) {
  const birdsThatAre = (state: KnownBird['state']) =>
    knownBirds.filter((bird) => bird.state === state).map(({ taxon }) => taxon.commonName);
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
              : 'Your settings leave too few birds for a round. Turn on another flyway or pack, or play shorter rounds.'}
          </p>
          {(points > 0 || streak > 0) && (
            <p className="home__rewards">
              {describePoints(points)}
              {streak > 0 && ` · ${String(streak)}-day streak`}
            </p>
          )}
          <BirdList title="Rusty" hint="due for review" names={birdsThatAre('rusty')} />
          <BirdList title="Sharp" hint="you know them now" names={birdsThatAre('sharp')} />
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
