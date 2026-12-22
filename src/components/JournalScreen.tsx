import { useEffect, useRef } from 'react';
import { groupNames } from '../game/group-names';
import {
  categoryNames,
  photosPerCategory,
  streakStart,
  type JournalGroup,
  type JournalSpecies,
} from '../game/journal';

function SpeciesEntry({ species }: { species: JournalSpecies }) {
  const { taxon, mastered, streak, categories, hasEnoughPhotos } = species;
  const known = categories.reduce((sum, category) => sum + category.known, 0);
  const needed = categories.length * photosPerCategory;
  return (
    <details className="journal__species">
      <summary>
        <span>{taxon.commonName}</span>{' '}
        <span className={mastered ? 'journal__mastered' : 'journal__count'}>
          {streak >= streakStart && `${String(streak)} in a row · `}
          {mastered ? 'Mastered' : `${String(known)} of ${String(needed)}`}
        </span>
      </summary>
      <ul>
        {categories.map(({ category, known: count }) => (
          <li key={category}>
            <span>{categoryNames[category]}</span>{' '}
            <span>
              {count} of {photosPerCategory}
            </span>
          </li>
        ))}
      </ul>
      {!mastered && !hasEnoughPhotos && (
        <p className="journal__count">
          DuckDeck does not have enough photos of this species yet to master it.
        </p>
      )}
    </details>
  );
}

interface JournalScreenProps {
  groups: readonly JournalGroup[];
  onDone: () => void;
}

/** The species the player has mastered, the ones still to learn, and the badges. */
export function JournalScreen({ groups, onDone }: JournalScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const all = groups.flatMap(({ species }) => species);

  return (
    <main className="screen journal">
      <h1 ref={headingRef} tabIndex={-1}>
        Field journal
      </h1>
      <p>
        {all.filter(({ mastered }) => mastered).length} of {all.length} species mastered
      </p>
      <p className="journal__rule">
        To master a species, get {photosPerCategory} different photos of each kind right: drakes and
        hens, on the water and in flight, drakes in eclipse plumage, and young birds. Master every
        species of a group in a flyway to earn its badge. You keep what you earn.
      </p>
      {groups.map(({ group, species, badges }) => (
        <section key={group} className="journal__group" aria-labelledby={`group-${group}`}>
          <h2 id={`group-${group}`}>{groupNames[group]}</h2>
          {species.map((entry) => (
            <SpeciesEntry key={entry.taxon.id} species={entry} />
          ))}
          <ul className="journal__badges" aria-label={`${groupNames[group]} badges`}>
            {badges.map(({ flyway, mastered, total, earned }) => (
              <li key={flyway.id} className={earned ? 'badge badge--earned' : 'badge'}>
                {flyway.name}: {earned ? 'badge earned' : `${String(mastered)} of ${String(total)}`}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
