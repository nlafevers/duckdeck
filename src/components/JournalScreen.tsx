import { useEffect, useRef } from 'react';
import type { SpeciesGroup } from '../content/schema';
import { recentCount, type JournalGroup, type SpeciesRecord } from '../game/journal';

const groupNames: Record<SpeciesGroup, string> = {
  'whistling-duck': 'Whistling-ducks',
  dabbler: 'Dabbling ducks',
  diver: 'Diving ducks',
  'sea-duck': 'Sea ducks',
  merganser: 'Mergansers',
  'stiff-tail': 'Stiff-tailed ducks',
  goose: 'Geese',
  swan: 'Swans',
  crane: 'Cranes',
  rail: 'Rails and coots',
  shorebird: 'Shorebirds',
};

function describeRecord(record: SpeciesRecord | undefined): string {
  if (!record) return 'Not seen yet';
  if (record.mastered) return 'Mastered';
  const right = String(record.recent.filter(Boolean).length);
  return record.recent.length < recentCount
    ? `${right} of ${String(record.recent.length)} right`
    : `${right} of the last ${String(recentCount)} right`;
}

interface JournalScreenProps {
  groups: readonly JournalGroup[];
  onDone: () => void;
}

/** The species the player has mastered, and the ones still to learn. */
export function JournalScreen({ groups, onDone }: JournalScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const total = groups.reduce((sum, { species }) => sum + species.length, 0);
  const mastered = groups.reduce((sum, { masteredCount }) => sum + masteredCount, 0);

  return (
    <main className="screen journal">
      <h1 ref={headingRef} tabIndex={-1}>
        Field journal
      </h1>
      <p>
        {mastered} of {total} species mastered in your flyways and packs.
      </p>
      <p className="journal__rule">
        Master a species by getting 4 of its last 5 cards right, on at least 3 different photos if
        it has that many. Master a whole group to earn its badge.
      </p>
      {groups.map(({ group, species, masteredCount, hasBadge }) => (
        <section key={group} className="journal__group" aria-labelledby={`group-${group}`}>
          <h2 id={`group-${group}`}>{groupNames[group]}</h2>
          <p className={hasBadge ? 'journal__badge' : 'journal__count'}>
            {hasBadge ? 'Badge earned' : `${String(masteredCount)} of ${String(species.length)}`}
          </p>
          <ul>
            {species.map(({ taxon, record }) => (
              <li key={taxon.id} className={record?.mastered ? 'journal__mastered' : undefined}>
                <span>{taxon.commonName}</span> <span>{describeRecord(record)}</span>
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
