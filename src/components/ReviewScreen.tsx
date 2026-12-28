import { useEffect, useRef, useState } from 'react';
import { loadReviewed, sendReview, troubleOf, type AccountTrouble } from '../account/service';
import type { Taxon } from '../content/schema';
import { modeNames } from '../game/mode-names';
import { loadUncertainPhotos } from '../review/load';
import type { Review, UncertainPhoto } from '../review/protocol';
import { troubleTexts } from './account-texts';
import { ReviewPhoto } from './ReviewPhoto';

interface ReviewScreenProps {
  /** Every bird in the collection. */
  birds: readonly Taxon[];
  /** Of the player's account, or null without one. */
  session: string | null;
  /** Whether the player has practiced enough for their answers to count. */
  isSkillKnown: boolean;
  onAccount: () => void;
  onDone: () => void;
}

function describeTrouble(trouble: AccountTrouble): string {
  if (trouble === 'unreachable') {
    return 'This needs a connection, and DuckDeck’s service cannot be reached. Check yours and try again.';
  }
  if (trouble === 'unknown') {
    return 'You are no longer signed in on this device. Open “Account” to sign in again.';
  }
  if (trouble === 'agreement') {
    return 'The privacy note has changed. Open “Account” to read it, and come back.';
  }
  return troubleTexts[trouble];
}

/** Players name photos whose bird is not certain yet (D-106). */
export function ReviewScreen({
  birds,
  session,
  isSkillKnown,
  onAccount,
  onDone,
}: ReviewScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  /** The photos that the player has not answered, the next one first. */
  const [waiting, setWaiting] = useState<readonly UncertainPhoto[] | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [named, setNamed] = useState(0);
  const [trouble, setTrouble] = useState<AccountTrouble | null>(null);
  /** An answer that is on its way, or that did not arrive. */
  const [unsent, setUnsent] = useState<Review | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (session === null) return;
    let isCurrent = true;
    Promise.all([
      loadUncertainPhotos().catch((error: unknown) => {
        console.error(error);
        return null;
      }),
      loadReviewed(session),
    ]).then(
      ([photos, reviewed]) => {
        if (!isCurrent) return;
        if (!photos) setTrouble('unreachable');
        else setWaiting(photos.filter(({ id }) => !reviewed.includes(id)));
      },
      (error: unknown) => {
        if (isCurrent) setTrouble(troubleOf(error));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [session, tries]);

  async function send(account: string, review: Review) {
    setUnsent(review);
    setTrouble(null);
    try {
      await sendReview(account, review);
      setWaiting((photos) => photos?.filter(({ id }) => id !== review.photo) ?? null);
      setNamed((count) => count + 1);
      setUnsent(null);
    } catch (error) {
      setTrouble(troubleOf(error));
    }
  }

  const next = waiting?.[0];

  function renderTrouble(account: string, problem: AccountTrouble) {
    return (
      <div role="alert">
        <p className="notice">{describeTrouble(problem)}</p>
        {problem === 'unknown' || problem === 'agreement' ? (
          <button type="button" className="button" onClick={onAccount}>
            Account
          </button>
        ) : (
          <button
            type="button"
            className="button"
            onClick={() => {
              if (unsent) {
                void send(account, unsent);
                return;
              }
              setTrouble(null);
              setTries(tries + 1);
            }}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  if (session !== null && hasStarted && next) {
    return (
      <main className="screen round">
        <p role="status">
          {named > 0 && 'Thank you! '}
          {waiting.length === 1 ? 'The last photo' : `${String(waiting.length)} photos to go`}
        </p>
        {trouble && renderTrouble(session, trouble)}
        <ReviewPhoto
          key={next.id}
          photo={next}
          birds={birds}
          isSending={unsent !== null}
          onAnswer={(review) => {
            void send(session, review);
          }}
          onSkip={() => {
            setWaiting([...waiting.slice(1), next]);
          }}
        />
        <button type="button" className="button button--quiet" onClick={onDone}>
          Stop
        </button>
      </main>
    );
  }

  return (
    <main className="screen about">
      <h1 ref={headingRef} tabIndex={-1}>
        Help name photos
      </h1>
      <p>
        Too few people have said which birds these photos show, so they are not in the game yet.
        Tell us what you see. When enough players agree, a photo joins the game.
      </p>
      <p>
        <strong>You will not see a right answer,</strong> because nobody is sure yet. There are no
        points either. If you cannot tell, say so. That helps more than a guess.
      </p>
      {session === null ? (
        <>
          <p>
            You need a DuckDeck account, so that everyone’s answers count once. It is free and has
            no name in it.
          </p>
          <button type="button" className="button" onClick={onAccount}>
            Account
          </button>
        </>
      ) : trouble ? (
        renderTrouble(session, trouble)
      ) : !waiting ? (
        <p>Loading…</p>
      ) : next ? (
        <>
          <p>
            An answer counts more if the player knows such birds well. DuckDeck works that out from
            the player’s answers in {modeNames.learning}, not from points.{' '}
            {!isSkillKnown && 'Yours start to count once you have answered about 30 cards there.'}
          </p>
          <button
            type="button"
            className="button"
            onClick={() => {
              setHasStarted(true);
            }}
          >
            {waiting.length === 1
              ? 'Show the photo'
              : `Start with ${String(waiting.length)} photos`}
          </button>
        </>
      ) : (
        <p role="status">
          <strong>{named > 0 ? 'Thank you!' : 'All done.'}</strong> You have named every photo that
          is waiting. New ones may come with an update.
        </p>
      )}
      <button type="button" className="button button--quiet" onClick={onDone}>
        Home
      </button>
    </main>
  );
}
