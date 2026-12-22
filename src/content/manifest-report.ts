import {
  photoLicenseSchema,
  photoTagsSchema,
  type Card,
  type PackManifest,
  type Photo,
} from './schema';
import { formatTable, type Row } from './table';

const tagKeys = ['sex', 'pose', 'distance', 'light'] as const;

function count(photos: readonly Photo[], matches: (photo: Photo) => boolean): number {
  return photos.filter(matches).length;
}

/** How many cards the report lists from each end of the rating scale. */
const extremeCards = 5;

function countRatings(ratings: readonly number[]): Row[] {
  const bands = new Map<number, number>();
  for (const rating of ratings) {
    const band = Math.floor(rating / 100) * 100;
    bands.set(band, (bands.get(band) ?? 0) + 1);
  }
  return [...bands]
    .sort(([a], [b]) => a - b)
    .map(([band, cards]) => [`${String(band)}–${String(band + 99)}`, cards]);
}

/**
 * Summarizes a built pack as Markdown: photos per taxon, tag, and license, card ratings, and
 * sample credits.
 */
export function formatManifestReport({ pack, version, taxa, photos, cards }: PackManifest): string {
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

  const byRating = [...cards].sort((a, b) => a.ratings.species - b.ratings.species);
  const toRows = (listed: readonly Card[]) =>
    listed.map(({ id, ratings }): Row => [id, ratings.species]);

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
    '## Cards per species rating',
    formatTable(['Rating', 'Cards'], countRatings(cards.map(({ ratings }) => ratings.species))),
    '## Easiest cards',
    formatTable(['Card', 'Rating'], toRows(byRating.slice(0, extremeCards))),
    '## Hardest cards',
    formatTable(['Card', 'Rating'], toRows(byRating.slice(-extremeCards).reverse())),
    '## Photos per license',
    formatTable(['License', 'Photos'], perLicense),
    '## Sample credits',
    credits.join('\n'),
  ].join('\n\n');
}
