import type { NoBag, Region, StateRegulations, Taxon } from '../content/schema';
import { fillTable } from '../bag-limits/bag-limits';
import { findFlyways } from './hunt';
import { countLimit } from './hunt-judge';
import type { SavedHunt } from './hunt-log';
import {
  measureBadge,
  measureStreak,
  sortByStart,
  type ModeAwards,
  type StreakResult,
} from '../progress/mode-awards';

/* The badges and the streak of Hunt Challenge Mode (DESIGN.md §2.4, D-116). */

/** Smaller bags count for nothing, because one or two lucky shots would fill them. */
export const fewestBirds = 3;

/** The kinds of birds that have a badge of their own. */
const birdKinds = {
  ducks: 'ducks',
  geese: 'geese',
  swans: 'swans',
  cranes: 'cranes',
  coots: 'coots',
  rails: 'rails and gallinules',
  snipe: 'snipe',
  woodcock: 'woodcock',
} as const;
type BirdKind = keyof typeof birdKinds;
const allKinds = Object.keys(birdKinds) as BirdKind[];

function kindOf({ id, group }: Pick<Taxon, 'id' | 'group'>): BirdKind | null {
  if (id === 'american-coot') return 'coots';
  if (id === 'wilsons-snipe') return 'snipe';
  if (id === 'american-woodcock') return 'woodcock';
  switch (group) {
    case 'whistling-duck':
    case 'dabbler':
    case 'diver':
    case 'sea-duck':
    case 'merganser':
    case 'stiff-tail':
      return 'ducks';
    case 'goose':
      return 'geese';
    case 'swan':
      return 'swans';
    case 'crane':
      return 'cranes';
    case 'rail':
      return 'rails';
    default:
      return null;
  }
}

export interface HuntPlaces {
  states: readonly StateRegulations[];
  /** Birds without a season in any state. */
  closed: readonly NoBag[];
  regions: readonly Region[];
  /** Every bird there is. */
  birds: readonly Taxon[];
}

/** What a hunter with these bags may take in a state, and the kinds of birds in them. */
function readBags(
  state: StateRegulations,
  bagIds: readonly string[],
  { closed, birds }: HuntPlaces,
): { limit: number; kinds: Set<BirdKind> } {
  const { bags } = fillTable(state);
  const taxa = new Set(bags.filter(({ id }) => bagIds.includes(id)).flatMap((bag) => bag.taxa));
  const wanted = birds.filter(({ id }) => taxa.has(id));
  return {
    limit: countLimit({ bags, closed: [...state.noBag, ...closed] }, wanted),
    kinds: new Set(wanted.flatMap((taxon) => kindOf(taxon) ?? [])),
  };
}

interface CountedHunt {
  flyways: string[];
  kinds: ReadonlySet<BirdKind>;
  /** How much of a full bag there was without a bad shot, from 0 to 1. */
  clean: number;
  /** The same, but birds with a wrong name and legal birds that got away count against it. */
  perfect: number;
}

/**
 * The hunts that count toward badges: those with the limits of a state as DuckDeck has them, so
 * that nobody earns a badge by entering limits that are easy to reach.
 */
function listCounted(hunts: readonly SavedHunt[], places: HuntPlaces): CountedHunt[] {
  return hunts.flatMap((hunt) => {
    const { region, season, bags, limit, legal, taken, misnamed, badShots } = hunt;
    const state = places.states.find((other) => other.region === region);
    if (!state || season !== state.season || limit < fewestBirds) return [];
    const { limit: full, kinds } = readBags(state, bags, places);
    // Hunts from before D-116 name the season also when the player had changed the limits.
    if (limit !== full) return [];
    return [
      {
        flyways: findFlyways(places.regions, region),
        kinds,
        clean: badShots === 0 ? taken / limit : 0,
        perfect: badShots === 0 ? (taken - misnamed) / Math.max(limit, legal) : 0,
      },
    ];
  });
}

function judge({ taken, badShots }: SavedHunt): StreakResult {
  if (badShots > 0) return 'ends';
  return taken >= fewestBirds ? 'extends' : null;
}

/** @param earlier The IDs of the badges that the player has already. */
export function measureHunts(
  hunts: readonly SavedHunt[],
  places: HuntPlaces,
  earlier: readonly string[],
): ModeAwards {
  const counted = listCounted(hunts, places);
  const flyways = places.regions.filter(({ kind }) => kind === 'flyway');
  return {
    badges: [
      measureBadge(
        { id: 'hunt/perfect', name: 'Perfect hunt' },
        counted.map(({ perfect }) => perfect),
        earlier,
      ),
      ...flyways.map(({ id, name }) =>
        measureBadge(
          { id: `hunt/flyway/${id}`, name: `Clean bag, ${name}` },
          counted.filter((hunt) => hunt.flyways.includes(id)).map(({ clean }) => clean),
          earlier,
        ),
      ),
      ...allKinds.map((kind) =>
        measureBadge(
          { id: `hunt/birds/${kind}`, name: `Clean bag of ${birdKinds[kind]}` },
          counted.filter(({ kinds }) => kinds.has(kind)).map(({ clean }) => clean),
          earlier,
        ),
      ),
    ],
    streak: measureStreak(sortByStart(hunts).map(judge)),
  };
}
