import {
  labelStatusSchema,
  photoLicenseSchema,
  photoTagsSchema,
  type PackManifest,
  type Photo,
  type Taxon,
} from './schema';
import { toCorrections } from '../engine/corrections';
import { rateDifficulty } from '../engine/difficulty';
import { readTraits, sexesLookAlike } from './traits';
import { formatTable, type Row } from './table';

const tagKeys = ['sex', 'pose', 'distance', 'light'] as const;

function count(photos: readonly Photo[], matches: (photo: Photo) => boolean): number {
  return photos.filter(matches).length;
}

/** How many cards the report lists from each end of the scale. */
const extremeCards = 5;

function formatSteps(steps: number): string {
  return steps.toFixed(1);
}

function countDifficulties(difficulties: readonly number[]): Row[] {
  const bands = new Map<number, number>();
  for (const difficulty of difficulties) {
    const band = Math.floor(difficulty);
    bands.set(band, (bands.get(band) ?? 0) + 1);
  }
  return [...bands]
    .sort(([a], [b]) => a - b)
    .map(([band, cards]) => [`${String(band)} to ${String(band + 1)}`, cards]);
}

/** Below the first number of steps, naming the species is easy. From the second one, it is hard. */
const mediumFrom = -0.5;
const hardFrom = 1;

export const levels = ['easy', 'medium', 'hard'] as const;
type Level = (typeof levels)[number];

function levelOf(steps: number): Level {
  if (steps < mediumFrom) return 'easy';
  return steps < hardFrom ? 'medium' : 'hard';
}

export interface Coverage {
  taxon: Taxon;
  photos: Photo[];
  cards: number;
  /** How many of the cards are easy, medium, and hard. */
  levels: Record<Level, number>;
}

/** What the pack has of each taxon. */
export function listCoverage(manifest: PackManifest): Coverage[] {
  const difficulties = listDifficulties(manifest);
  return manifest.taxa.map((taxon) => {
    const photos = manifest.photos.filter((photo) => photo.taxon === taxon.id);
    const ids = new Set(photos.map(({ id }) => id));
    const own = difficulties.filter(({ photo }) => ids.has(photo));
    const levels = { easy: 0, medium: 0, hard: 0 };
    for (const { difficulty } of own) levels[levelOf(difficulty)] += 1;
    return { taxon, photos, cards: own.length, levels };
  });
}

/** Kinds of birds that a pack should show, and which photos count as one. */
const kinds: readonly [string, (photo: Photo, taxon: Taxon) => boolean][] = [
  ['drakes', ({ tags }, taxon) => readTraits(tags, taxon).sex === 'drake'],
  ['hens', ({ tags }, taxon) => readTraits(tags, taxon).sex === 'hen'],
  ['drakes in eclipse', ({ tags }, taxon) => readTraits(tags, taxon).eclipse === 'yes'],
  ['young birds', ({ tags }, taxon) => readTraits(tags, taxon).age === 'young'],
  ['birds in flight', ({ tags }) => tags.pose === 'flying'],
];

/** What a taxon has no cards or photos of. */
export function listGaps({ taxon, photos, levels: counts }: Coverage): string[] {
  const missingLevels = levels.filter((level) => counts[level] === 0);
  const missingKinds = kinds
    .filter(([kind]) => {
      if (kind === 'drakes' || kind === 'hens') return !sexesLookAlike(taxon);
      return kind !== 'drakes in eclipse' || taxon.hasEclipse;
    })
    .filter(([, isKind]) => !photos.some((photo) => isKind(photo, taxon)))
    .map(([kind]) => kind);
  return [...missingLevels.map((level) => `${level} cards`), ...missingKinds];
}

/** Cards with how hard it is to name the species from unlike choices, in steps, easiest first. */
export function listDifficulties({ taxa, photos, cards, difficulty }: PackManifest) {
  const corrections = toCorrections([difficulty]);
  const asked = { subject: 'species', way: 'unlike' } as const;
  return cards
    .flatMap(({ id, photo: photoId, crop }) => {
      const photo = photos.find((item) => item.id === photoId);
      const taxon = taxa.find((item) => item.id === photo?.taxon);
      if (!photo || !taxon) return [];
      const { value } = rateDifficulty(
        { id, photo: photoId, taxon, tags: photo.tags, crop },
        asked,
        corrections,
      );
      return [{ id, photo: photoId, crop, difficulty: value }];
    })
    .sort((a, b) => a.difficulty - b.difficulty);
}

/**
 * Summarizes a built pack as Markdown: photos per taxon, tag, and license, the difficulty
 * of cards, and sample credits.
 */
export function formatManifestReport(manifest: PackManifest): string {
  const { pack, version, taxa, photos, cards } = manifest;
  const coverage = listCoverage(manifest);
  const perTaxon = coverage.map((own): Row => [
    own.taxon.commonName,
    own.photos.length,
    own.cards,
    ...kinds.map(([, isKind]) => count(own.photos, (photo) => isKind(photo, own.taxon))),
    ...levels.map((level) => own.levels[level]),
  ]);
  const gaps = coverage
    .map((own): Row => [own.taxon.commonName, listGaps(own).join(', ')])
    .filter(([, missing]) => missing !== '');
  const perLabel = labelStatusSchema.options.map((status): Row => [
    status,
    count(photos, ({ labelStatus }) => labelStatus === status),
  ]);

  const perTag = tagKeys.flatMap((key) =>
    photoTagsSchema.shape[key].options.map((value): Row => [
      key,
      value,
      count(photos, ({ tags }) => tags[key] === value),
    ]),
  );
  const perLicense = photoLicenseSchema.options
    .map((license): Row => [license, count(photos, (photo) => photo.license === license)])
    .filter(([, total]) => total !== 0);

  const difficulties = listDifficulties(manifest);
  const toRows = (listed: typeof difficulties) =>
    listed.map(({ id, difficulty }): Row => [id, formatSteps(difficulty)]);

  const credits = taxa.flatMap((taxon) => {
    const photo = photos.find((item) => item.taxon === taxon.id);
    return photo ? [`- ${taxon.commonName}: ${photo.attribution} <${photo.sourceUrl}>`] : [];
  });

  return [
    `# ${pack.name} ${version}: ${String(photos.length)} photos, ${String(cards.length)} cards, ${String(taxa.length)} taxa`,
    '## Photos per taxon',
    formatTable(
      [
        'Taxon',
        'Photos',
        'Cards',
        'Drakes',
        'Hens',
        'Eclipse',
        'Young',
        'Flying',
        'Easy',
        'Medium',
        'Hard',
      ],
      perTaxon,
    ),
    `Easy cards are below ${String(mediumFrom)} steps, and hard ones start at ${String(hardFrom)}.`,
    '## Gaps',
    gaps.length === 0 ? 'None.' : formatTable(['Taxon', 'Nothing of'], gaps),
    '## Photos by where the label comes from',
    formatTable(['Label', 'Photos'], perLabel),
    '## Photos per tag',
    formatTable(['Tag', 'Value', 'Photos'], perTag),
    '## Cards by difficulty of naming the species',
    formatTable(
      ['Steps', 'Cards'],
      countDifficulties(difficulties.map(({ difficulty }) => difficulty)),
    ),
    '## Easiest cards',
    formatTable(['Card', 'Steps'], toRows(difficulties.slice(0, extremeCards))),
    '## Hardest cards',
    formatTable(['Card', 'Steps'], toRows(difficulties.slice(-extremeCards).reverse())),
    '## Photos per license',
    formatTable(['License', 'Photos'], perLicense),
    '## Sample credits',
    credits.join('\n'),
  ].join('\n\n');
}
