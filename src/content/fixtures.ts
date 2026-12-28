import type { Attempt } from '../game/attempt';
import { buildDeck, type Deck } from '../game/deck';
import { listFilterOptions, selectAll } from '../game/filters';
import { toCards, toPhotos } from './curation';
import type { ContentLibrary } from './integrity';
import type {
  Abundance,
  CuratedPhoto,
  DifficultyRecords,
  FederalRegulations,
  PackManifest,
  SpeciesGroup,
  StateRegulations,
  Taxon,
} from './schema';

/** Test data: a small, valid content library that tests can break on purpose. */

export function makeTaxon(id: string, overrides: Partial<Taxon> = {}): Taxon {
  return {
    id,
    commonName: id,
    otherNames: [],
    scientificName: `Anas ${id.replaceAll('-', '')}`,
    group: 'dabbler',
    hasEclipse: true,
    bandingCode: null,
    inaturalistTaxonId: null,
    lookAlikes: [],
    confusion: { breedingMale: 'low', other: 'medium' },
    fieldMarks: ['A field mark.'],
    sources: ['survey'],
    ...overrides,
  };
}

type Form = NonNullable<Taxon['forms']>['listed'][number];

/** A form of a Mallard, by default. */
export function makeForm(id: string, overrides: Partial<Form> = {}): Form {
  return {
    id,
    commonName: id,
    shortName: id,
    scientificName: `Anas mallard ${id.replaceAll('-', '')}`,
    inaturalistTaxonId: 1,
    fieldMarks: [`A field mark of ${id}.`],
    sources: ['survey'],
    ...overrides,
  };
}

/** Gives a species forms, besides others that are not listed. */
export function makeForms(...listed: Form[]): Pick<Taxon, 'forms'> {
  return { forms: { listed, hasOthers: true } };
}

export function makeCuratedPhoto(
  number: number,
  overrides: Partial<CuratedPhoto> = {},
): CuratedPhoto {
  const id = String(number);
  return {
    id: `inat-${id}`,
    source: 'inaturalist',
    sourceUrl: `https://www.inaturalist.org/observations/${id}`,
    imageUrl: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/large.jpg`,
    bytes: 200_000,
    author: 'A. Photographer',
    license: 'CC-BY-4.0',
    attribution: '(c) A. Photographer, some rights reserved (CC BY)',
    labelStatus: 'agreed',
    identifications: { agreeing: 3, disagreeing: 0, checked: '2026-01-01' },
    tags: {
      sex: 'male',
      age: 'adult',
      plumage: 'breeding',
      pose: 'swimming',
      view: 'side',
      light: 'good',
      distance: 'close',
      visibleFieldMarks: ['green head'],
    },
    crops: [{ id: 'full', crop: null }],
    ...overrides,
  };
}

export const noDifficulty: DifficultyRecords = { bird: {}, view: {}, photo: {}, question: {} };

/** No state opens a season for the Mottled Duck. */
export function makeFederalRegulations(): FederalRegulations {
  return {
    season: '2026-27',
    checked: '2026-09-15',
    sources: [
      {
        id: 'federal-rules',
        title: 'Federal rules',
        publisher: 'An agency',
        url: 'https://www.fws.gov/rules',
        accessed: '2026-09-15',
      },
    ],
    noBag: [
      {
        taxa: ['mottled-duck'],
        status: 'protected',
        reason: 'A protected bird.',
        sources: ['federal-rules'],
      },
    ],
  };
}

/** A state that allows 4 Mallards a day, with 2 hens. */
export function makeStateRegulations(overrides: Partial<StateRegulations> = {}): StateRegulations {
  return {
    region: 'us-xx',
    season: '2026-27',
    checked: '2026-09-15',
    sources: [
      {
        id: 'state-rules',
        title: 'State rules',
        publisher: 'A state agency',
        url: 'https://wildlife.example.gov/rules',
        accessed: '2026-09-15',
      },
    ],
    bags: [
      {
        id: 'ducks',
        name: 'Ducks',
        taxa: ['mallard'],
        limit: 4,
        rules: [
          {
            label: 'Hen Mallards',
            taxa: ['mallard'],
            hensOnly: true,
            limit: 2,
            sources: ['state-rules'],
          },
        ],
        sources: ['state-rules'],
      },
    ],
    noBag: [],
    ...overrides,
  };
}

export function makeLibrary(): ContentLibrary {
  return {
    sources: [
      {
        id: 'survey',
        title: 'A survey',
        publisher: 'An agency',
        url: 'https://example.gov/survey',
        accessed: '2026-01-01',
      },
    ],
    taxa: [
      makeTaxon('mallard', { lookAlikes: ['mottled-duck'] }),
      makeTaxon('mottled-duck', { lookAlikes: ['mallard'] }),
    ],
    lookAlikeGroups: [{ id: 'mallards', name: 'Mallards', taxa: ['mallard', 'mottled-duck'] }],
    packs: [
      { id: 'ducks', name: 'Ducks', description: 'Ducks.', taxa: ['mallard', 'mottled-duck'] },
    ],
    regionSets: [
      {
        id: 'test-flyways',
        name: 'Test flyways',
        note: 'For tests.',
        sources: ['survey'],
        regions: [
          { id: 'east', name: 'East', kind: 'flyway', parents: [] },
          { id: 'west', name: 'West', kind: 'flyway', parents: [] },
          {
            id: 'us-xx',
            name: 'Splitland',
            kind: 'state',
            parents: [
              { region: 'east', part: 'East of the divide' },
              { region: 'west', part: 'West of the divide' },
            ],
          },
        ],
      },
    ],
    taxonRegions: [
      { taxon: 'mallard', region: 'east', abundance: 'common', sources: ['survey'], note: 'Note.' },
      {
        taxon: 'mottled-duck',
        region: 'west',
        abundance: 'rare',
        sources: ['survey'],
        note: 'Note.',
      },
    ],
    curations: [
      { taxon: 'mallard', photos: [makeCuratedPhoto(1)] },
      { taxon: 'mottled-duck', photos: [makeCuratedPhoto(2)] },
    ],
    difficulty: noDifficulty,
    lookAlikeChanges: { added: [], removed: [] },
    regulations: {
      federal: makeFederalRegulations(),
      states: [makeStateRegulations()],
      ceilings: [],
    },
    photoSearches: { searches: [], gaps: [] },
  };
}

interface PlayableTaxon {
  id: string;
  commonName: string;
  group: SpeciesGroup;
  /** One of its look-alikes in the pack. */
  lookAlike?: string;
  /** Null where the species does not occur. */
  east: Abundance | null;
  west: Abundance | null;
}

const playableTaxa: readonly PlayableTaxon[] = [
  {
    id: 'mallard',
    commonName: 'Mallard',
    group: 'dabbler',
    lookAlike: 'wood-duck',
    east: 'common',
    west: 'common',
  },
  {
    id: 'wood-duck',
    commonName: 'Wood Duck',
    group: 'dabbler',
    lookAlike: 'mallard',
    east: 'common',
    west: null,
  },
  { id: 'redhead', commonName: 'Redhead', group: 'diver', east: 'rare', west: 'common' },
  { id: 'bufflehead', commonName: 'Bufflehead', group: 'sea-duck', east: 'common', west: 'rare' },
  { id: 'ruddy-duck', commonName: 'Ruddy Duck', group: 'stiff-tail', east: 'rare', west: 'rare' },
  {
    id: 'american-coot',
    commonName: 'American Coot',
    group: 'rail',
    east: 'uncommon',
    west: 'uncommon',
  },
];

/** A pack with enough photos and species groups to play: three photos of each of six species. */
export function makePlayableManifest(): PackManifest {
  const { sources, regionSets } = makeLibrary();
  const curations = playableTaxa.map(({ id: taxon }, index) => ({
    taxon,
    photos: [1, 2, 3].map((photo) =>
      makeCuratedPhoto(index * 10 + photo, {
        crops: [
          { id: 'full', crop: null },
          { id: 'tight', crop: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 } },
        ],
      }),
    ),
  }));
  const taxa = playableTaxa.map(({ id, commonName, group, lookAlike }) =>
    makeTaxon(id, { commonName, group, lookAlikes: lookAlike ? [lookAlike] : [] }),
  );
  return {
    schemaVersion: 8,
    version: '0.1.0',
    pack: {
      id: 'test-pack',
      name: 'Test pack',
      description: 'For tests.',
      taxa: playableTaxa.map(({ id }) => id),
    },
    sources,
    regionSets,
    taxa,
    taxonRegions: playableTaxa.flatMap(({ id, east, west }) =>
      Object.entries({ east, west }).flatMap(([region, abundance]) =>
        abundance ? [{ taxon: id, region, abundance, sources: ['survey'], note: 'Note.' }] : [],
      ),
    ),
    photos: curations.flatMap(toPhotos),
    cards: toCards(curations),
    difficulty: noDifficulty,
  };
}

type AttemptV2 = Extract<Attempt, { formatVersion: 2 }>;
type AttemptV3 = Extract<Attempt, { formatVersion: 3 }>;
type AttemptV4 = Extract<Attempt, { formatVersion: 4 }>;
type AttemptV5 = Extract<Attempt, { formatVersion: 5 }>;
type AttemptV6 = Extract<Attempt, { formatVersion: 6 }>;
type AttemptV7 = Extract<Attempt, { formatVersion: 7 }>;

interface AttemptOptions extends Partial<AttemptV7> {
  /** The taxon ID that the player answered, or null for "I don't know". Right by default. */
  given?: string | null;
}

/** A saved answer: by default, a right one from four choices, worth 1.3 points. */
export function makeAttempt({
  taxon = 'mallard',
  given = taxon,
  ...overrides
}: AttemptOptions = {}): AttemptV7 {
  return {
    formatVersion: 7,
    id: crypto.randomUUID(),
    player: '00000000-0000-4000-8000-000000000000',
    round: crypto.randomUUID(),
    mode: 'learning',
    birdSet: null,
    comparedWith: null,
    pack: 'test-pack',
    packVersion: '0.1.0',
    card: 'card',
    photo: 'photo',
    taxon,
    parts: [
      {
        subject: 'species',
        way: 'unlike',
        choices: [taxon, 'redhead', 'bufflehead', 'ruddy-duck'],
        expected: taxon,
        given,
        points: given === taxon ? 1.3 : 0,
      },
    ],
    typed: null,
    hints: [],
    answerLimitMs: null,
    photoLimitMs: null,
    appVersion: '0.1.0',
    engineVersion: 1,
    answeredAt: '2026-01-01T12:00:00.000Z',
    responseMs: 1000,
    ...overrides,
  };
}

/** The same answer as saved from DD-2.4 until DD-2.5, when there were no surveys. */
export function makeAttemptV6(options: AttemptOptions = {}): AttemptV6 {
  return { ...(makeAttempt(options) as unknown as AttemptV6), formatVersion: 6 };
}

/** The same answer as saved from DD-2.1 until DD-2.4, when there were no hunts. */
export function makeAttemptV5(options: AttemptOptions = {}): AttemptV5 {
  return { ...(makeAttempt(options) as unknown as AttemptV5), formatVersion: 5 };
}

/** The same answer as saved from DD-1.9 until DD-2.1, when no question asked about a form. */
export function makeAttemptV4(options: AttemptOptions = {}): AttemptV4 {
  return { ...(makeAttempt(options) as unknown as AttemptV4), formatVersion: 4 };
}

/** The same answer as DD-1.15 saved it. */
export function makeAttemptV3(options: AttemptOptions = {}): AttemptV3 {
  const attempt: Partial<AttemptV7> = makeAttempt(options);
  delete attempt.birdSet;
  delete attempt.comparedWith;
  return {
    ...(attempt as unknown as Omit<AttemptV4, 'birdSet' | 'comparedWith'>),
    formatVersion: 3,
    mode: 'learning',
  };
}

/** An answer as saved from DD-1.8 until DD-1.15: by default, a right one about the species. */
export function makeAttemptV2(overrides: Partial<AttemptV2> = {}): AttemptV2 {
  return {
    formatVersion: 2,
    id: crypto.randomUUID(),
    round: crypto.randomUUID(),
    mode: 'standard',
    pack: 'test-pack',
    packVersion: '0.1.0',
    card: 'card',
    taxon: 'mallard',
    type: 'species',
    difficulty: 800,
    traits: {},
    answerTraits: {},
    format: 'choice',
    choices: ['mallard', 'redhead', 'bufflehead', 'ruddy-duck'],
    timeLimitMs: null,
    answer: 'mallard',
    correct: true,
    answeredAt: '2026-01-01T12:00:00.000Z',
    responseMs: 1000,
    ...overrides,
  };
}

/** Every flyway and pack selected, as when the player has not chosen any. */
export function makeDeck(manifest: PackManifest = makePlayableManifest()): Deck {
  return buildDeck([manifest], selectAll(listFilterOptions([manifest])));
}
