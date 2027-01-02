import { useEffect, useRef } from 'react';
import type { Taxon } from '../content/schema';
import type { KnownBird } from '../engine/learning-round';
import {
  cardsThatCount,
  rightCardsNeeded,
  type GroupProgress,
} from '../challenge/challenge-awards';
import { groupNames } from '../game/group-names';
import { fewestBirds } from '../hunt/hunt-awards';
import {
  categoryNames,
  photosPerCategory,
  streakStart,
  type JournalGroup,
  type JournalSpecies,
} from './journal';
import type { ModeAwards } from './mode-awards';
import { modeNames } from '../game/mode-names';
import { fewestPhotos } from '../survey/survey-awards';
import { huntStreakName } from '../hunt/hunt-texts';
import { ModeAwardsSection } from './ModeAwardsSection';
import { surveyStreakName } from '../survey/survey-texts';

interface SpeciesEntryProps {
  species: JournalSpecies;
  /** Undefined when the player does not know the bird yet. */
  state: KnownBird['state'] | undefined;
  showStreak: boolean;
}

const stateNames = { sharp: 'Sharp', rusty: 'Rusty' };

function SpeciesEntry({ species, state, showStreak }: SpeciesEntryProps) {
  const { taxon, mastered, streak, categories, hasEnoughPhotos } = species;
  const known = categories.reduce((sum, category) => sum + category.known, 0);
  const needed = categories.length * photosPerCategory;
  return (
    <details className="journal__species">
      <summary>
        <span>{taxon.commonName}</span>{' '}
        <span className={mastered ? 'journal__mastered' : 'journal__count'}>
          {state && `${stateNames[state]} · `}
          {showStreak && streak >= streakStart && `${String(streak)} in a row · `}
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
  knownBirds: readonly KnownBird[];
  /** Whether to show badges and streaks. */
  showRewards: boolean;
  /** The badges to earn in ID Challenge Mode. */
  lookAlikeGroups: readonly GroupProgress[];
  hunts: ModeAwards;
  surveys: ModeAwards;
  /** Every bird in the collection, for their names. */
  birds: readonly Pick<Taxon, 'id' | 'commonName'>[];
  onDone: () => void;
}

/** One look-alike group, with how well the player tells its birds apart. */
function GroupEntry({ progress, names }: { progress: GroupProgress; names: Map<string, string> }) {
  const { group, birds, earned } = progress;
  const known = birds.filter(({ isKnown }) => isKnown).length;
  return (
    <details className="journal__species">
      <summary>
        <span>{group.name}</span>{' '}
        <span className={earned ? 'journal__mastered' : 'journal__count'}>
          {earned ? 'Badge earned' : `${String(known)} of ${String(birds.length)} birds`}
        </span>
      </summary>
      <ul>
        {birds.map(({ taxon, right }) => (
          <li key={taxon}>
            <span>{names.get(taxon) ?? taxon}</span>{' '}
            <span>
              {right} of the last {cardsThatCount}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The species the player has mastered, the ones still to learn, and the badges. */
export function JournalScreen({
  groups,
  knownBirds,
  showRewards,
  lookAlikeGroups,
  hunts,
  surveys,
  birds,
  onDone,
}: JournalScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const states = new Map(knownBirds.map(({ taxon, state }) => [taxon.id, state]));
  const names = new Map(birds.map(({ id, commonName }) => [id, commonName]));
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
        hens, on the water and in flight, drakes in eclipse plumage, and young birds. A miss starts
        that kind over, until you have finished it.{' '}
        {showRewards && 'Master every species of a group in a flyway to earn its badge.'} You keep
        what you earn.
      </p>
      {groups.map(({ group, species, badges }) => (
        <section key={group} className="journal__group" aria-labelledby={`group-${group}`}>
          <h2 id={`group-${group}`}>{groupNames[group]}</h2>
          {species.map((entry) => (
            <SpeciesEntry
              key={entry.taxon.id}
              species={entry}
              state={states.get(entry.taxon.id)}
              showStreak={showRewards}
            />
          ))}
          {showRewards && (
            <ul className="journal__badges" aria-label={`${groupNames[group]} badges`}>
              {badges.map(({ flyway, mastered, total, earned }) => (
                <li key={flyway.id} className={earned ? 'badge badge--earned' : 'badge'}>
                  {flyway.name}:{' '}
                  {earned ? 'badge earned' : `${String(mastered)} of ${String(total)}`}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {showRewards && (
        <section className="journal__group" aria-labelledby="look-alike-groups">
          <h2 id="look-alike-groups">Look-alikes in {modeNames['id-challenge']}</h2>
          <p className="journal__rule">
            Earn a badge for telling the birds of a group apart. Name each of them right on{' '}
            {rightCardsNeeded} of your last {cardsThatCount} cards of it. Groups with birds that
            have no photos yet have to wait.
          </p>
          {lookAlikeGroups.map((progress) => (
            <GroupEntry key={progress.group.id} progress={progress} names={names} />
          ))}
        </section>
      )}
      {showRewards && (
        <>
          <ModeAwardsSection
            id="hunt-awards"
            title={modeNames['hunt-challenge']}
            awards={hunts}
            streakName={huntStreakName}
          >
            A clean bag is a full bag without a bad shot. For a perfect hunt, also take every legal
            bird, and name each one right if you chose to name them. Badges count only with the
            state’s own limits. Hunts with fewer than {fewestBirds} birds do not count.
          </ModeAwardsSection>
          <ModeAwardsSection
            id="survey-awards"
            title={modeNames['survey-challenge']}
            awards={surveys}
            streakName={surveyStreakName}
          >
            A perfect report has every species and every number right, and nothing that was not
            there. Reports on fewer than {fewestPhotos} photos do not count.
          </ModeAwardsSection>
        </>
      )}
      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
