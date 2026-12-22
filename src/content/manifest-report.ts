import { photoLicenseSchema, photoTagsSchema, type PackManifest, type Photo } from './schema';
import { formatTable, type Row } from './table';

const tagKeys = ['sex', 'pose', 'distance', 'light'] as const;

function count(photos: readonly Photo[], matches: (photo: Photo) => boolean): number {
  return photos.filter(matches).length;
}

/** Summarizes a built pack as Markdown: photos per taxon, tag, and license, with sample credits. */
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
    '## Photos per license',
    formatTable(['License', 'Photos'], perLicense),
    '## Sample credits',
    credits.join('\n'),
  ].join('\n\n');
}
