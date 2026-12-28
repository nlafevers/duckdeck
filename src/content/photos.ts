import { isCommonsFileOf } from './commons';
import { findDuplicates } from './duplicates';
import { listTraitValues } from './traits';
import {
  photoLicenseSchema,
  type Card,
  type Photo,
  type PhotoLicense,
  type PhotoSource,
  type Taxon,
} from './schema';

interface SourceRule {
  sourceUrl: RegExp;
  imageUrl: RegExp;
  licenses: readonly PhotoLicense[];
}

/**
 * What a photo record from each source must look like. iNaturalist keeps openly licensed images in
 * its open-data bucket, so an image URL from anywhere else means the photo is not openly licensed.
 * The remaining source gets its rule when it is first used; until then it is refused.
 */
const sourceRules: Partial<Record<PhotoSource, SourceRule>> = {
  inaturalist: {
    sourceUrl: /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/,
    imageUrl:
      /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/(medium|large|original)\.(jpg|JPG|jpeg|png)$/,
    licenses: ['CC0-1.0', 'CC-BY-4.0'],
  },
  usfws: {
    sourceUrl: /^https:\/\/www\.fws\.gov\/media\/[a-z0-9-]+$/,
    imageUrl: /^https:\/\/www\.fws\.gov\/sites\/default\/files\/[^\s?#]+\.(jpg|jpeg|png)$/i,
    // The library also has photos that are "used by permission", which others may not use.
    licenses: ['public-domain'],
  },
  'wikimedia-commons': {
    sourceUrl: /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s?#]+$/,
    // Files under /wikipedia/en/ and the like can be under fair use, which does not cover DuckDeck.
    imageUrl:
      /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/[^\s?#]+\.(jpg|jpeg|png)$/i,
    // Commons has share-alike photos too. The schema has no name for their licenses.
    licenses: photoLicenseSchema.options,
  },
};

export function findPhotoProblems(photos: readonly Photo[], taxa: readonly Taxon[]): string[] {
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  const problems = [
    ...findDuplicates(photos.map((photo) => photo.id)).map(
      (id) => `Duplicate photo ID: ${String(id)}`,
    ),
    ...findDuplicates(photos.map((photo) => photo.imageUrl)).map(
      (url) => `Image is used by more than one photo: ${String(url)}`,
    ),
  ];

  for (const photo of photos) {
    const label = `Photo ${photo.id}`;
    const taxon = byId.get(photo.taxon);
    const { form } = photo.tags;
    if (!taxon) problems.push(`${label}: taxon ${photo.taxon} does not exist`);
    else if (form !== undefined && !listTraitValues('form', taxon).includes(form))
      problems.push(`${label}: form ${form} is not one of ${photo.taxon}`);

    const rule = sourceRules[photo.source];
    if (!rule) {
      problems.push(`${label}: source ${photo.source} is not supported yet`);
      continue;
    }
    if (!rule.sourceUrl.test(photo.sourceUrl))
      problems.push(`${label}: source URL is not a page on ${photo.source}`);
    if (!rule.imageUrl.test(photo.imageUrl))
      problems.push(`${label}: image URL is not an openly licensed image on ${photo.source}`);
    if (photo.source === 'wikimedia-commons' && !isCommonsFileOf(photo.imageUrl, photo.sourceUrl))
      problems.push(`${label}: the image is not the one that its page shows`);
    if (!rule.licenses.includes(photo.license))
      problems.push(`${label}: ${photo.source} does not offer the license ${photo.license}`);
  }
  return problems;
}

export function findCardProblems(cards: readonly Card[], photos: readonly Photo[]): string[] {
  const sexes = new Map(photos.map((photo) => [photo.id, photo.tags.sex]));
  return [
    ...findDuplicates(cards.map((card) => card.id)).map((id) => `Duplicate card ID: ${String(id)}`),
    ...cards
      .filter((card) => !sexes.has(card.photo))
      .map((card) => `Card ${card.id}: photo ${card.photo} does not exist`),
    ...cards.flatMap(({ id, photo, birds, drakes }) => {
      const isMixed = sexes.get(photo) === 'mixed' && birds !== undefined;
      if (isMixed && (drakes === undefined || drakes >= birds))
        return [`Card ${id}: needs a number of drakes that leaves at least one hen`];
      if (!isMixed && drakes !== undefined)
        return [`Card ${id}: counts drakes, but its photo does not show both sexes`];
      return [];
    }),
  ];
}
