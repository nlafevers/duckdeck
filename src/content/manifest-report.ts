import { photoLicenseSchema, photoTagsSchema, type PackManifest, type Photo } from './schema';
import { toCorrections } from '../engine/corrections';
import { rateDifficulty } from '../engine/difficulty';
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
  const perTaxon = taxa.map((taxon): Row => {
    const own = photos.filter((photo) => photo.taxon === taxon.id);
    const ids = new Set(own.map((photo) => photo.id));
    return [
      taxon.commonName,
      own.length,
      cards.filter((card) => ids.has(card.photo)).length,
      count(own, ({ tags }) => tags.sex === 'male'),
      count(own, ({ tags }) => tags.sex === 'female'),
      count(own, ({ tags }) => tags.pose === 'flying'),
      count(own, ({ labelStatus }) => labelStatus === 'verified'),
    ];
  });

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
    formatTable(['Taxon', 'Photos', 'Cards', 'Male', 'Female', 'Flying', 'Verified'], perTaxon),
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
