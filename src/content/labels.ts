import { rateDifficulty } from '../engine/difficulty';
import { levelOf } from './levels';
import type { CuratedPhoto, Curation, Taxon } from './schema';

/*
 * When a photo's label can be trusted (D-067): when a person who knows waterfowl confirmed it, when
 * a wildlife agency published it, when a named validator of Artsobservasjoner approved it (D-117), or
 * when enough people agree on the species and nobody disagrees.
 * Players count too, when they named the bird without being told what is right (D-106).
 */

/** How many people besides the photographer have to agree. */
const peopleNeeded = 2;
const peopleNeededForHardPhotos = 3;

/** Whether the engine expects the whole photo to be hard to name. */
export function isHardToName({ id, tags }: Pick<CuratedPhoto, 'id' | 'tags'>, taxon: Taxon) {
  const card = { id, photo: id, taxon, tags, crop: null };
  return levelOf(rateDifficulty(card, { subject: 'species', way: 'unlike' }).value) === 'hard';
}

/**
 * Whether a wildlife agency published the photo with its label. Commons has photos from agencies
 * and from anybody else, so its records say which agency it was (D-111).
 */
function isFromAgency({ source, agency }: Pick<CuratedPhoto, 'source' | 'agency'>): boolean {
  return source === 'usfws' || source === 'us-government' || agency !== undefined;
}

/** Whether a validator of Artsobservasjoner approved the species from the photo (D-117). */
function isValidated({ source, validator }: Pick<CuratedPhoto, 'source' | 'validator'>): boolean {
  return source === 'artsobservasjoner' && validator !== undefined;
}

/** How many people have to agree on a photo, or null when an agency or validator named the bird. */
export function countPeopleNeeded(photo: CuratedPhoto, taxon: Taxon): number | null {
  if (isFromAgency(photo) || isValidated(photo)) return null;
  return isHardToName(photo, taxon) ? peopleNeededForHardPhotos : peopleNeeded;
}

/**
 * Whether the form that a photo is tagged with can be trusted. Few people name forms, so two are
 * enough, however hard the photo is (D-077).
 */
export function isFormAgreed(photo: CuratedPhoto): boolean {
  if (isFromAgency(photo)) return true;
  const { agreeing, disagreeing } = photo.formIdentifications ?? { agreeing: 0, disagreeing: 0 };
  return disagreeing === 0 && agreeing >= peopleNeeded;
}

/** The label status that the recorded identifications support. `verified` always stays. */
export function judgeLabel(photo: CuratedPhoto, taxon: Taxon): CuratedPhoto['labelStatus'] {
  if (photo.labelStatus === 'verified') return 'verified';
  const needed = countPeopleNeeded(photo, taxon);
  if (needed === null) return 'agreed';
  const { agreeing, disagreeing } = photo.identifications ?? { agreeing: 0, disagreeing: 0 };
  const isConfirmed = agreeing >= needed || photo.review !== undefined;
  return disagreeing === 0 && isConfirmed ? 'agreed' : 'unverified';
}

/**
 * Whether a photo that players doubted can come back: since then, as many people as a new photo
 * needs have agreed on its label, and nobody disagrees.
 */
export function canReturn({ heldBack, doubt, identifications }: CuratedPhoto): boolean {
  if (!heldBack || !doubt || !identifications) return false;
  const { agreeing, disagreeing } = identifications;
  return disagreeing === 0 && agreeing >= doubt.agreeing + peopleNeeded;
}

/** Photos whose label status does not fit the rule, and unverified ones that are not held back. */
export function findLabelProblems(
  curations: readonly Curation[],
  taxa: readonly Taxon[],
): string[] {
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  return curations.flatMap(({ taxon: taxonId, photos }) => {
    const taxon = byId.get(taxonId);
    if (!taxon) return [];
    return photos.flatMap((photo) => {
      const label = `Photo ${photo.id}`;
      if (photo.agency !== undefined && photo.source !== 'wikimedia-commons') {
        return [`${label}: only photos from wikimedia-commons name an agency`];
      }
      if (photo.validator !== undefined && photo.source !== 'artsobservasjoner') {
        return [`${label}: only photos from artsobservasjoner name a validator`];
      }
      if (photo.validator === photo.author) {
        return [`${label}: the photographer cannot be the validator`];
      }
      if (photo.tags.form !== undefined && !isFormAgreed(photo)) {
        return [`${label}: too few people agree on the form ${photo.tags.form}`];
      }
      if (photo.labelStatus === 'agreed' && judgeLabel(photo, taxon) !== 'agreed') {
        return [`${label}: too few people agree on the species`];
      }
      if (photo.labelStatus === 'unverified' && !photo.heldBack) {
        return [`${label}: is unverified, so it has to be held back`];
      }
      return [];
    });
  });
}
