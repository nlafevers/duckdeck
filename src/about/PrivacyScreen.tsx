import { useEffect, useRef } from 'react';
import { reportAddress } from './addresses';
import { AccountPrivacy } from '../account/AccountPrivacy';

interface PrivacyScreenProps {
  onDone: () => void;
}

/** What happens to the player's data. The home screen links here, for parents too (D-095). */
export function PrivacyScreen({ onDone }: PrivacyScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen about">
      <h1 ref={headingRef} tabIndex={-1}>
        Privacy
      </h1>

      <section className="panel" aria-labelledby="privacy-device">
        <h2 id="privacy-device">Without an account</h2>
        <p>
          You do not need an account to play. DuckDeck has no ads and no tracking. Your answers,
          your settings, and the photos you download stay on this device. DuckDeck does not send
          them to anyone, so nobody can restore them for you either.
        </p>
        <p>
          The app comes from GitHub, and the photos come from DuckDeck’s own storage at Cloudflare.
          Like every website, they can see your internet address when your device loads something
          from them.
        </p>
        <p>
          The daily challenge and its leaderboard come from DuckDeck’s own service, also at
          Cloudflare. Your device only tells it which day it is for you. Your answers are not sent.
        </p>
        <p>
          To delete everything, clear the data of this site in your browser’s settings. Removing the
          app from your home screen may not delete it.
        </p>
      </section>

      <section className="panel" aria-labelledby="privacy-account">
        <h2 id="privacy-account">With an account</h2>
        <p>
          An account saves your progress and brings it to your other devices. Nothing is sent before
          you have read this and agreed.
        </p>
        <AccountPrivacy />
      </section>

      <section className="panel" aria-labelledby="privacy-photos">
        <h2 id="privacy-photos">When you share photos</h2>
        <p>
          Your photos go to iNaturalist, not to DuckDeck, and iNaturalist’s own rules apply there.
          Everyone can see them, with the name you use there. DuckDeck gets only the link, and asks
          iNaturalist about the photo. It does not keep which player shared it. When a photo joins
          the game, the credits show the name from iNaturalist, as its license asks.
        </p>
      </section>

      <section className="panel" aria-labelledby="privacy-parents">
        <h2 id="privacy-parents">For parents</h2>
        <p>
          Children can play and have an account too, because an account does not say who somebody
          is. Its random number is used only to run DuckDeck: to sign in, to keep the progress
          together, and to rate the photos. It is never used to contact anyone, for ads, or to
          describe a person, and nobody else gets it.
        </p>
        <p>
          The leaderboard of the daily challenge is public, and nobody is on it without joining. The
          names on it come from a list, such as “Quiet Pintail 42”. Players cannot type a name, send
          messages, or find out who somebody is.
        </p>
        <p>
          Sharing photos needs an account at iNaturalist, which is for people from 13 years on. A
          parent can create one for a younger child.
        </p>
        <p>
          You can delete your child’s account under “Account” on their device, with everything in
          it. You can also write to{' '}
          <a href={`mailto:${reportAddress}?subject=DuckDeck`}>{reportAddress}</a> with the player
          number that is shown there, to have it deleted or to ask what is in it.
        </p>
      </section>

      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
