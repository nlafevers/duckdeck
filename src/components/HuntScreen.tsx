import { useEffect, useState } from 'react';
import type { Taxon } from '../content/schema';
import {
  drawTurn,
  findEnd,
  listBag,
  scoreOf,
  type Hunt,
  type HuntedCard,
  type HuntEnd,
  type HuntTurn,
} from '../game/hunt';
import { formatPoints } from './describe-points';
import { describeBag, describeLimits } from './hunt-texts';
import { HuntTurnView } from './HuntTurnView';

interface HuntScreenProps {
  hunt: Hunt;
  /** Every bird in the collection, to judge typed names. */
  names: readonly Taxon[];
  /** Called after every bird, with all birds so far. `end` says whether that was the last one. */
  onBird: (past: readonly HuntedCard[], end: HuntEnd | null, responseMs: number) => void;
  onFinish: (past: readonly HuntedCard[], end: HuntEnd) => void;
}

interface Progress {
  past: readonly HuntedCard[];
  /** The bird on screen. */
  turn: HuntTurn | null;
  /** The bird after this one, once the player has decided about this one. */
  next: HuntTurn | null;
  end: HuntEnd | null;
  /** Photos that did not load. */
  skipped: readonly string[];
}

/** A hunt, bird by bird. Use a new `key` for each hunt. */
export function HuntScreen({ hunt, names, onBird, onFinish }: HuntScreenProps) {
  const [progress, setProgress] = useState<Progress>(() => {
    const turn = drawTurn(hunt, []);
    return { past: [], turn, next: null, end: turn ? null : 'no-birds', skipped: [] };
  });
  const { past, turn, next, end, skipped } = progress;
  const nextImageUrl = next?.question.source.photo.imageUrl;

  // Fetch the next photo while the player reads about this one.
  useEffect(() => {
    if (nextImageUrl) new Image().src = nextImageUrl;
  }, [nextImageUrl]);

  if (!turn) return null;
  const { settings, rules, limit } = hunt;
  const bag = listBag(past);
  const isDecided = past.at(-1)?.question === turn.question;
  const number = past.length + (isDecided ? 0 : 1);

  /** Goes on to a bird, or ends the hunt when there is none. */
  function show(upcoming: HuntTurn | null, left: readonly string[] = skipped) {
    if (upcoming) setProgress({ past, turn: upcoming, next: null, end: null, skipped: left });
    else onFinish(past, end ?? 'no-birds');
  }

  return (
    <main className="screen round">
      <div className="round__bar">
        <p>
          Bird {number}
          {settings.length !== null && ` of ${String(settings.length)}`}
        </p>
        {/* The score would tell how many birds are in the bag. */}
        {settings.showBag && <p>Score: {formatPoints(scoreOf(hunt, past))}</p>}
        <button
          type="button"
          className="button button--quiet"
          onClick={() => {
            onFinish(past, end ?? 'went-home');
          }}
        >
          End hunt
        </button>
      </div>
      <HuntTurnView
        key={turn.question.card.photo}
        turn={turn}
        hunt={hunt}
        names={names}
        isLast={end !== null}
        onDecide={(hunted, responseMs) => {
          const updated = [...past, hunted];
          const ended = findEnd(hunt, updated);
          const upcoming = ended ? null : drawTurn(hunt, updated, { skipped });
          const reason = ended ?? (upcoming ? null : 'no-birds');
          setProgress({ past: updated, turn, next: upcoming, end: reason, skipped });
          onBird(updated, reason, responseMs);
        }}
        onNext={() => {
          show(next);
        }}
        onSkip={() => {
          const left = [...skipped, turn.question.card.photo];
          show(isDecided ? next : drawTurn(hunt, past, { skipped: left }), left);
        }}
      />
      {settings.showBag && (
        <section className="hunt__bag" aria-label="Your bag">
          <strong>
            In the bag: {bag.length} of {limit}
          </strong>
          {bag.length > 0 && <p>{describeBag(bag)}</p>}
        </section>
      )}
      <details className="hunt__limits">
        <summary>Your limits</summary>
        <ul>
          {rules.bags
            .filter(({ id }) => settings.bags.includes(id))
            .map((entry) => (
              <li key={entry.id}>
                <strong>{entry.name}:</strong> {describeLimits(entry)}
              </li>
            ))}
        </ul>
      </details>
    </main>
  );
}
