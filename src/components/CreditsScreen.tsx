import { useEffect, useMemo, useRef } from 'react';
import type { PackManifest } from '../content/schema';
import { listCredits } from '../game/credits';
import { PhotoCredit } from './PhotoCredit';

interface CreditsScreenProps {
  /** Every installed pack, also those that the player turned off. */
  manifests: readonly PackManifest[];
  onDone: () => void;
}

/** Who took each photo, under which license, and what the flyway ranges are based on. */
export function CreditsScreen({ manifests, onDone }: CreditsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { species, sources } = useMemo(() => listCredits(manifests), [manifests]);
  const photos = species.flatMap((entry) => entry.photos);
  const photographers = new Set(photos.map(({ photo }) => photo.author));

  return (
    <main className="screen credits">
      <h1 ref={headingRef} tabIndex={-1}>
        Credits
      </h1>
      <p>
        DuckDeck is made of {photos.length} photos by {photographers.size}{' '}
        {photographers.size === 1 ? 'photographer' : 'photographers'}, who let others share and
        reuse their work. Thank you!
      </p>
      <section className="panel" aria-labelledby="photo-credits">
        <h2 id="photo-credits">Photos</h2>
        <p className="credits__note">
          DuckDeck shows smaller copies of the photos, and “cropped” means that some cards show only
          a part of the photo. The photographers and the U.S. Fish and Wildlife Service have no part
          in DuckDeck and do not endorse it.
        </p>
        <div className="credits__species">
          {species.map(({ taxon, photos: ofSpecies }) => (
            <details key={taxon.id} className="journal__species">
              <summary>
                <span>{taxon.commonName}</span>{' '}
                <span className="journal__count">
                  {ofSpecies.length} {ofSpecies.length === 1 ? 'photo' : 'photos'}
                </span>
              </summary>
              <ul className="credits__photos">
                {ofSpecies.map(({ photo, cropped }) => (
                  <li key={photo.id}>
                    <PhotoCredit photo={photo} cropped={cropped} showSource />
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>
      <section className="panel" aria-labelledby="range-credits">
        <h2 id="range-credits">Flyways and ranges</h2>
        <p className="credits__note">
          Which birds occur in which flyway is DuckDeck’s own summary of these publications.
        </p>
        <ul className="credits__sources">
          {sources.map(({ id, title, publisher, url }) => (
            <li key={id}>
              <a href={url} target="_blank" rel="noreferrer">
                {title}
              </a>
              , {publisher}
            </li>
          ))}
        </ul>
      </section>
      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
