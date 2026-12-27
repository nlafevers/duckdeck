import { useEffect, useRef } from 'react';
import { appVersion } from '../app-version';
import { reportAddress, repository } from './addresses';

function OutsideLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

interface AboutScreenProps {
  /** Whether any photo's label still waits for an expert. */
  hasUnchecked: boolean;
  /** Null until the packs are there. */
  onCredits: (() => void) | null;
  onPrivacy: () => void;
  onDone: () => void;
}

/** What DuckDeck is and is not, and what happens to the player's data. */
export function AboutScreen({ hasUnchecked, onCredits, onPrivacy, onDone }: AboutScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen about">
      <h1 ref={headingRef} tabIndex={-1}>
        About DuckDeck
      </h1>
      <p>
        DuckDeck helps hunters, birders, and surveyors practice waterfowl identification with real
        photos.
      </p>

      <section className="panel" aria-labelledby="about-training">
        <h2 id="about-training">For training only</h2>
        <p>
          DuckDeck does not tell you which birds you may hunt. Seasons, bag limits, and protected
          birds depend on where you are, and can change every year. Before you hunt, check the
          current regulations of your state or province with its wildlife agency.
        </p>
        <p>
          In the United States, the{' '}
          <OutsideLink href="https://www.ecfr.gov/current/title-50/chapter-I/subchapter-B/part-20">
            federal rules for hunting migratory birds
          </OutsideLink>{' '}
          apply as well.
        </p>
        <p>
          A bird in the field is harder to tell than one in a photo. If you are not sure what it is,
          do not shoot.
        </p>
        {hasUnchecked && (
          <p>
            The species in each photo is what several people on iNaturalist agreed on, or what the
            U.S. Fish and Wildlife Service published. Sex, age, and plumage come from the
            photographer’s notes or from what the photo shows. No expert has checked all of the
            photos, so a few answers may be wrong.
          </p>
        )}
      </section>

      <section className="panel" aria-labelledby="about-privacy">
        <h2 id="about-privacy">Your privacy</h2>
        <p>
          DuckDeck has no ads and no tracking. Your answers stay on this device, unless you create
          an account to save them.
        </p>
        <button type="button" className="button button--quiet" onClick={onPrivacy}>
          Read the privacy note
        </button>
      </section>

      <section className="panel" aria-labelledby="about-software">
        <h2 id="about-software">Credits and software</h2>
        {onCredits && (
          <button type="button" className="button button--quiet" onClick={onCredits}>
            See the photo credits
          </button>
        )}
        <p>
          DuckDeck is free software under the{' '}
          <OutsideLink href={`${repository}/blob/main/LICENSE`}>
            GNU General Public License v3.0
          </OutsideLink>
          , without any warranty. You can read and change its{' '}
          <OutsideLink href={repository}>source code</OutsideLink>. It uses{' '}
          <OutsideLink href={`${import.meta.env.BASE_URL}licenses.txt`}>
            other open-source software
          </OutsideLink>
          .
        </p>
        <p>
          Did you find a wrong answer or another mistake? Write to{' '}
          <a href={`mailto:${reportAddress}?subject=DuckDeck`}>{reportAddress}</a>, and please say
          which bird it was and who took the photo. If you have a GitHub account, you can also{' '}
          <OutsideLink href={`${repository}/issues`}>report it there</OutsideLink>, where everyone
          can read it.
        </p>
        <p className="credits__note">Version {appVersion}</p>
      </section>

      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
