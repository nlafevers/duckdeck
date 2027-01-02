import type { ReactNode } from 'react';
import type { KnownBird } from '../engine/learning-round';
import type { Mode } from '../game/attempt';
import type { SpecialStreak } from '../challenge/challenge-awards';
import { modeNames } from '../game/mode-names';
import { describePoints } from '../game/describe-points';
import { describeStreaks } from '../progress/describe-streaks';

interface HomeScreenProps {
  status: 'loading' | 'ready' | 'failed';
  /** What rounds draw from, such as "Ducks & Coots · All flyways". */
  selection: string;
  /** Whether the selection has enough birds for a round. */
  playable: boolean;
  hasUnchecked: boolean;
  online: boolean;
  /** Whether rounds use only downloaded photos, as they do without a connection. */
  usesDownloads: boolean;
  /** Shown above the modes, such as a new version of the app. */
  notices: ReactNode;
  /** Whether there are enough photos for a challenge. */
  challengeable: boolean;
  /** Whether the birds for a hunt have been loaded. */
  huntable: boolean;
  /** Whether there are enough photos for a survey. */
  surveyable: boolean;
  /** Points earned in each mode, in total. Bad hunts can take theirs below zero. */
  points: Record<Mode, number>;
  knownBirds: readonly KnownBird[];
  /** Days of play in a row, in any mode. */
  streak: number;
  /** From ID Challenge Mode. */
  specialStreaks: readonly SpecialStreak[];
  /** The points of today's daily challenge, or null while the player has not finished it. */
  dailyPoints: number | null;
  onDaily: () => void;
  onLearn: () => void;
  onChallenge: () => void;
  onHunt: () => void;
  onSurvey: () => void;
  onJournal: () => void;
  onSettings: () => void;
  onDownloads: () => void;
  onAccount: () => void;
  onReview: () => void;
  onSharePhoto: () => void;
  onPrivacy: () => void;
  onAbout: () => void;
  onCredits: () => void;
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

interface ModeButtonProps {
  mode: Mode;
  hint: string;
  points: number;
  disabled: boolean;
  onStart: () => void;
}

function ModeButton({ mode, hint, points, disabled, onStart }: ModeButtonProps) {
  return (
    <button
      type="button"
      className={mode === 'learning' ? 'mode mode--main' : 'mode'}
      aria-label={modeNames[mode]}
      aria-describedby={`${mode}-hint ${mode}-points`}
      disabled={disabled}
      onClick={onStart}
    >
      <strong>{modeNames[mode]}</strong>
      <span id={`${mode}-hint`}>{hint}</span>
      <span id={`${mode}-points`} className="mode__points">
        {points !== 0 && describePoints(points)}
      </span>
    </button>
  );
}

export function HomeScreen({
  status,
  selection,
  playable,
  hasUnchecked,
  online,
  usesDownloads,
  notices,
  challengeable,
  huntable,
  surveyable,
  points,
  knownBirds,
  streak,
  specialStreaks,
  dailyPoints,
  onDaily,
  onLearn,
  onChallenge,
  onHunt,
  onSurvey,
  onJournal,
  onSettings,
  onDownloads,
  onAccount,
  onReview,
  onSharePhoto,
  onPrivacy,
  onAbout,
  onCredits,
  onRetry,
}: HomeScreenProps) {
  const birdsThatAre = (state: KnownBird['state']) =>
    knownBirds.filter((bird) => bird.state === state).map(({ taxon }) => taxon.commonName);
  const tooFew = !usesDownloads
    ? 'Your settings leave too few birds for a round. Turn on another flyway or pack, or play shorter rounds.'
    : online
      ? 'There are too few downloaded photos for a round. Download more, or turn off “Use only downloaded photos”.'
      : 'You are offline, and there are too few downloaded photos for a round. Download some when you have a connection again.';
  return (
    <main className="screen home">
      <h1 className="home__title">DuckDeck</h1>
      <p className="home__tagline">
        Practice waterfowl identification with real photos, from close-up drakes to distant flocks.
      </p>
      {notices}
      {status === 'failed' ? (
        <div role="alert">
          <p>The photo pack could not be loaded. Check your connection.</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <div className="home__modes">
          <ModeButton
            mode="learning"
            hint="Finds the right level for you, and brings birds back before you forget them."
            points={points.learning}
            disabled={status === 'loading' || !playable}
            onStart={onLearn}
          />
          <button
            type="button"
            className="mode"
            aria-label="Daily Challenge"
            aria-describedby="daily-hint daily-points"
            disabled={status === 'loading'}
            onClick={onDaily}
          >
            <strong>Daily Challenge</strong>
            <span id="daily-hint">Ten birds, the same for everyone today. See who is ahead.</span>
            <span id="daily-points" className="mode__points">
              {dailyPoints !== null && `Today: ${describePoints(dailyPoints)}`}
            </span>
          </button>
          <ModeButton
            mode="id-challenge"
            hint="You set the difficulty: the birds, how much to name, and the time."
            points={points['id-challenge']}
            disabled={status === 'loading' || !challengeable}
            onStart={onChallenge}
          />
          <ModeButton
            mode="hunt-challenge"
            hint="Fire or hold on each bird, and fill a legal bag."
            points={points['hunt-challenge']}
            disabled={status === 'loading' || !huntable}
            onStart={onHunt}
          />
          <ModeButton
            mode="survey-challenge"
            hint="Watch the birds go by, then report which ones and how many."
            points={points['survey-challenge']}
            disabled={status === 'loading' || !surveyable}
            onStart={onSurvey}
          />
        </div>
      )}
      {status === 'loading' && <p>Loading…</p>}
      {status === 'ready' && (
        <>
          <p>{playable ? selection : tooFew}</p>
          {usesDownloads && playable && (
            <p>{online ? '' : 'You are offline. '}Rounds use your downloaded photos.</p>
          )}
          {streak > 0 && <p className="home__rewards">{streak}-day streak</p>}
          {specialStreaks.length > 0 && (
            <p className="home__birds">
              <strong>Special streaks:</strong> {describeStreaks(specialStreaks)}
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
            <button type="button" className="button button--quiet" onClick={onDownloads}>
              Play offline
            </button>
            <button type="button" className="button button--quiet" onClick={onAccount}>
              Account
            </button>
            <button type="button" className="button button--quiet" onClick={onReview}>
              Help name photos
            </button>
            <button type="button" className="button button--quiet" onClick={onSharePhoto}>
              Share your photos
            </button>
          </div>
        </>
      )}
      {hasUnchecked && (
        <p className="home__status">
          Several people agreed on the species in each photo, but no expert has checked them, so a
          few answers may be wrong.
        </p>
      )}
      <footer className="home__status">
        <p>For training only. Check your current hunting regulations before you hunt.</p>
        <button type="button" className="link-button" onClick={onAbout}>
          About DuckDeck
        </button>
        <button type="button" className="link-button" onClick={onPrivacy}>
          Privacy
        </button>
        {status === 'ready' && (
          <button type="button" className="link-button" onClick={onCredits}>
            Photo credits
          </button>
        )}
      </footer>
    </main>
  );
}
