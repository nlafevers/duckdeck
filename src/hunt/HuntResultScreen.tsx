import { useEffect, useRef } from 'react';
import {
  isBadShot,
  isMisnamed,
  listBag,
  scoreOf,
  tally,
  type Hunt,
  type HuntedCard,
  type HuntEnd,
} from './hunt';
import { modeNames } from '../game/mode-names';
import { describePoints, formatPoints } from '../game/describe-points';
import {
  describeBag,
  describeHunted,
  describeViolation,
  describeWrongName,
  huntStreakName,
} from './hunt-texts';
import { NewAwards, type ResultAwards } from '../progress/NewAwards';

interface HuntResultScreenProps {
  hunt: Hunt;
  past: readonly HuntedCard[];
  end: HuntEnd;
  /** The scores of all hunts since the app opened, and ever, including this one. */
  sessionScore: number;
  lifetimeScore: number;
  /** What the hunt earned, or null to leave it out. */
  awards: ResultAwards | null;
  /** Whether this hunt could not be saved on the device. */
  saveFailed: boolean;
  onHuntAgain: () => void;
  onChange: () => void;
  onLearn: () => void;
  onHome: () => void;
}

const endTexts: Record<HuntEnd, string> = {
  'full-bag': 'You filled your bag.',
  'last-bird': 'No more birds came by.',
  'bad-shot': 'It was a strict hunt, so the bad shot ended it.',
  'no-birds': 'There were no more photos of birds.',
  'went-home': 'You went home.',
};

/** The score of a hunt, and how it came about. */
export function HuntResultScreen({
  hunt,
  past,
  end,
  sessionScore,
  lifetimeScore,
  awards,
  saveFailed,
  onHuntAgain,
  onChange,
  onLearn,
  onHome,
}: HuntResultScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { limit, value, badShotCost, settings } = hunt;
  const { legal, taken, misnamed, badShots } = tally(past, settings);
  const bad = past.filter((hunted) => isBadShot(hunted, settings));
  const missed = past.filter((hunted) => isBadShot(hunted, settings) || isMisnamed(hunted));
  const toReview = [...new Set(missed.map(({ question }) => question.taxon.commonName))].sort();
  const bagText = describeBag(listBag(past));

  return (
    <main className="screen summary">
      <h1 ref={headingRef} tabIndex={-1}>
        {end === 'full-bag' ? 'Full bag!' : 'The hunt is over'}
      </h1>
      <p>{endTexts[end]}</p>
      <p className="summary__score">{describePoints(scoreOf(hunt, past))}</p>
      <NewAwards awards={awards} streakName={huntStreakName} />
      <ul className="hunt__sum">
        <li>
          Your bag: {taken} of {limit}
          {bagText && <p className="hunt__birds">{bagText}</p>}
        </li>
        <li>
          You took {taken} of {legal} legal {legal === 1 ? 'bird' : 'birds'}
        </li>
        {misnamed > 0 && <li>Legal birds named wrong: {misnamed}, for no points</li>}
        <li>
          {badShots === 0
            ? 'No bad shots'
            : `Bad shots: ${String(badShots)}, for ${formatPoints(-badShots * badShotCost * value)}`}
        </li>
        <li>A perfect hunt earns {describePoints(value)}</li>
      </ul>
      <p>
        This session: <strong>{formatPoints(sessionScore)}</strong> · Lifetime:{' '}
        <strong>{formatPoints(lifetimeScore)}</strong>
      </p>
      {bad.length > 0 && (
        <section aria-labelledby="bad-shots">
          <h2 id="bad-shots">Bad shots</h2>
          <ul className="summary__review">
            {bad.map((hunted) => (
              <li key={hunted.question.card.photo}>
                <strong>{describeHunted(hunted)}.</strong>{' '}
                {hunted.violation
                  ? describeViolation(hunted.violation)
                  : hunted.response && `${describeWrongName(hunted.response)}.`}
              </li>
            ))}
          </ul>
        </section>
      )}
      {toReview.length > 0 && (
        <section aria-labelledby="review-heading">
          <h2 id="review-heading">Species to review</h2>
          <p>They come up in {modeNames.learning} while their packs are turned on.</p>
          <ul className="summary__review">
            {toReview.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      )}
      {saveFailed && (
        <p className="notice" role="alert">
          Your hunt could not be saved on this device. Private browsing or full storage can cause
          this.
        </p>
      )}
      <p>For training only. Check your current hunting regulations before you hunt.</p>
      <div className="actions">
        <button type="button" className="button" onClick={onHuntAgain}>
          Hunt again
        </button>
        <button type="button" className="button button--quiet" onClick={onChange}>
          Change hunt
        </button>
        <button type="button" className="button button--quiet" onClick={onLearn}>
          {modeNames.learning}
        </button>
        <button type="button" className="button button--quiet" onClick={onHome}>
          Home
        </button>
      </div>
    </main>
  );
}
