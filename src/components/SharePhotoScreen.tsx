import { useEffect, useId, useRef, useState } from 'react';
import { sharePhoto, troubleOf, type AccountTrouble } from '../account/service';
import { sourceUrlOf } from '../content/inaturalist';
import type { Taxon } from '../content/schema';
import { readObservation } from '../sharing/link';
import type { Verdict } from '../sharing/protocol';
import type { SharedPhoto } from '../storage/saved-shared-photos';
import { troubleTexts } from './account-texts';
import { OutsideLink } from './OutsideLink';
import { refusalTexts } from './sharing-texts';

interface SharePhotoScreenProps {
  /** Every bird in the collection. */
  birds: readonly Taxon[];
  /** Of the player's account, or null without one. */
  session: string | null;
  /** What the player shared from this device, the latest first. */
  shared: readonly SharedPhoto[];
  /** The pages of all photos in the game. */
  inGame: ReadonlySet<string>;
  onShared: (photo: SharedPhoto) => void;
  onAccount: () => void;
  onDone: () => void;
}

type Outcome = Verdict | { result: 'no-link' } | { result: 'trouble'; trouble: AccountTrouble };

/** How many people besides the photographer have to agree on the species (D-067). */
const peopleNeeded = 2;

function describeTrouble(trouble: AccountTrouble): string {
  if (trouble === 'unreachable') {
    return 'DuckDeck’s service cannot be reached. Check your connection and try again.';
  }
  if (trouble === 'busy') return 'That were many links in a short time. Try again in a minute.';
  if (trouble === 'unknown') {
    return 'You are no longer signed in on this device. Open “Account” to sign in again.';
  }
  if (trouble === 'agreement') {
    return 'The privacy note has changed. Open “Account” to read it, and share the link again.';
  }
  return troubleTexts[trouble];
}

/** How to give a photo to DuckDeck: through iNaturalist, under an open license (D-105). */
export function SharePhotoScreen({
  birds,
  session,
  shared,
  inGame,
  onShared,
  onAccount,
  onDone,
}: SharePhotoScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const nameOf = (taxon: string) => birds.find((bird) => bird.id === taxon)?.commonName ?? taxon;

  async function share(account: string) {
    const observation = readObservation(text);
    if (observation === null) {
      setOutcome({ result: 'no-link' });
      return;
    }
    setBusy(true);
    setOutcome(null);
    try {
      const verdict = await sharePhoto(account, observation);
      setOutcome(verdict);
      if (verdict.result === 'shared') {
        onShared({ observation, taxon: verdict.taxon });
        setText('');
      }
    } catch (error) {
      setOutcome({ result: 'trouble', trouble: troubleOf(error) });
    } finally {
      setBusy(false);
    }
  }

  function renderOutcome() {
    if (!outcome) return null;
    if (outcome.result === 'shared') {
      const { taxon, photos, agreeing } = outcome;
      return (
        <p role="status">
          <strong>Thank you!</strong> DuckDeck now knows about{' '}
          {photos === 1 ? 'your photo' : `your ${String(photos)} photos`} of this bird:{' '}
          {nameOf(taxon)}.{' '}
          {agreeing < peopleNeeded &&
            'Before it can join the game, at least two other people on iNaturalist have to agree on the species. That can take a while.'}
        </p>
      );
    }
    const message =
      outcome.result === 'no-link'
        ? 'This is not a link to an observation. It looks like this: https://www.inaturalist.org/observations/12345'
        : outcome.result === 'trouble'
          ? describeTrouble(outcome.trouble)
          : refusalTexts[outcome.result];
    return (
      <p className="notice" role="alert">
        {message}
      </p>
    );
  }

  return (
    <main className="screen about">
      <h1 ref={headingRef} tabIndex={-1}>
        Share your photos
      </h1>
      <p>
        Did you take a good photo of a duck, a goose, or another bird in DuckDeck? It can become
        part of the game. Hens, young birds, and birds that are flying or far away help the most.
      </p>

      <section className="panel" aria-labelledby={`${id}-steps`}>
        <h2 id={`${id}-steps`}>How it works</h2>
        <p>
          Photos come to DuckDeck through iNaturalist, a free website where people help each other
          name plants and animals.
        </p>
        <ol className="steps">
          <li>
            Create an account on{' '}
            <OutsideLink href="https://www.inaturalist.org/signup">iNaturalist</OutsideLink>. You
            have to be 13 or older. For younger children, a parent can create one.
          </li>
          <li>
            In your account settings on its website, open “Content &amp; Display”. Under
            “Licensing”, choose <strong>CC BY</strong> or <strong>CC0</strong> for your photos.
            iNaturalist’s usual license does not allow DuckDeck to use them.
          </li>
          <li>
            Upload your photo with its date and place, and name the bird. Use only photos that you
            took yourself, of wild birds, without people in them.
          </li>
          <li>Paste the link to your observation below.</li>
        </ol>
        <p>
          <strong>Before you choose a license:</strong> with CC BY, everyone may use, change, and
          even sell your photo, as long as they name you. With CC0, they do not have to name you.
          You cannot take either one back. Your photo and the name you use on iNaturalist are public
          there, and DuckDeck shows that name in its credits. You can hide the exact place by
          choosing “Obscured” as the location’s privacy.
        </p>
      </section>

      <section className="panel" aria-labelledby={`${id}-share`}>
        <h2 id={`${id}-share`}>Share a link</h2>
        {session === null ? (
          <>
            <p>To share a link, you need a DuckDeck account. It is free and has no name in it.</p>
            <button type="button" className="button" onClick={onAccount}>
              Account
            </button>
          </>
        ) : (
          <>
            <form
              className="code-form"
              onSubmit={(event) => {
                event.preventDefault();
                void share(session);
              }}
            >
              <label htmlFor={`${id}-link`}>Link to your observation</label>
              <input
                id={`${id}-link`}
                className="typed__input"
                value={text}
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="inaturalist.org/observations/…"
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
              <button type="submit" className="button" disabled={busy || text.trim() === ''}>
                {busy ? 'Checking…' : 'Share'}
              </button>
            </form>
            {renderOutcome()}
            {outcome?.result === 'trouble' &&
              (outcome.trouble === 'agreement' || outcome.trouble === 'unknown') && (
                <button type="button" className="button button--quiet" onClick={onAccount}>
                  Account
                </button>
              )}
            <p className="credits__note">
              DuckDeck keeps only the number of the observation and the species, not who shared it.
              The list is public.
            </p>
          </>
        )}
      </section>

      {shared.length > 0 && (
        <section className="panel" aria-labelledby={`${id}-list`}>
          <h2 id={`${id}-list`}>Shared from this device</h2>
          <ul>
            {shared.map(({ observation, taxon }) => {
              const url = sourceUrlOf(observation);
              return (
                <li key={observation}>
                  <OutsideLink href={url}>{nameOf(taxon)}</OutsideLink>:{' '}
                  {inGame.has(url) ? <strong>in the game</strong> : 'not in the game yet'}
                </li>
              );
            })}
          </ul>
          <p className="credits__note">
            New photos join the game with an update. Not every photo fits, for example when a bird
            already has many like it.
          </p>
        </section>
      )}

      <button type="button" className="button button--quiet" onClick={onDone}>
        Home
      </button>
    </main>
  );
}
