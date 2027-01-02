import type { CuratedPhoto, Curation, Taxon } from '../content/schema';
import { readTraits, sexesLookAlike } from '../content/traits';
import { drawSimilar } from '../challenge/challenge';
import { randomFor } from '../game/random';
import { reviewTraits, type ReviewTrait, type UncertainPhoto } from './protocol';

/**
 * Whether the photo waits for somebody to say what it shows: too few people have named the bird, or
 * the stronger players doubt its label. Other photos are only held back to stay new (D-069).
 */
export function isUncertain({
  heldBack,
  labelStatus,
  doubt,
}: Pick<CuratedPhoto, 'heldBack' | 'labelStatus' | 'doubt'>): boolean {
  return heldBack === true && (labelStatus === 'unverified' || doubt !== undefined);
}

/** The photos that need a copy on the photo site: those of the packs, and the uncertain ones. */
export function listHosted(curations: readonly Curation[]): Curation[] {
  return curations.map(({ taxon, photos }) => ({
    taxon,
    photos: photos.filter((photo) => !photo.heldBack || isUncertain(photo)),
  }));
}

/**
 * What the tags leave open, as far as it can be seen in birds of this species. A photo of a pair
 * leaves nothing open, because there is no single answer.
 */
export function listOpenTraits({ tags }: Pick<CuratedPhoto, 'tags'>, taxon: Taxon): ReviewTrait[] {
  const known = readTraits(tags, taxon);
  return reviewTraits.filter((trait) => {
    if (known[trait] !== undefined) return false;
    if (trait === 'age') return tags.age === 'unknown';
    if (sexesLookAlike(taxon)) return false;
    // Young birds of both sexes look much the same.
    if (trait === 'sex') return tags.sex === 'unknown' && known.age !== 'young';
    return taxon.hasEclipse && tags.plumage === 'unknown' && tags.sex !== 'mixed';
  });
}

/**
 * The photos for players to name, in the same order for everyone, so that the first ones soon have
 * enough answers. Birds with the fewest photos in the game come first, and neighbors in the list are
 * different birds.
 */
export function listUncertainPhotos(
  curations: readonly Curation[],
  taxa: readonly Taxon[],
): UncertainPhoto[] {
  const byId = new Map(taxa.map((taxon) => [taxon.id, taxon]));
  const inGame = ({ photos }: Curation) => photos.filter(({ heldBack }) => !heldBack).length;
  const birds = [...curations]
    .sort((a, b) => inGame(a) - inGame(b) || (a.taxon < b.taxon ? -1 : 1))
    .flatMap(({ taxon: id, photos }) => {
      const taxon = byId.get(id);
      return taxon
        ? [photos.filter(isUncertain).map((photo) => toUncertain(photo, taxon, taxa))]
        : [];
    });
  const most = Math.max(0, ...birds.map((photos) => photos.length));
  return Array.from({ length: most }, (_, index) =>
    birds.flatMap((photos) => photos[index] ?? []),
  ).flat();
}

function toUncertain(photo: CuratedPhoto, taxon: Taxon, taxa: readonly Taxon[]): UncertainPhoto {
  const { id, sourceUrl, imageUrl, attribution, license, crops, doubt } = photo;
  const drawn = drawSimilar(taxon, { taxa }, randomFor(id)).map((bird) => bird.id);
  // What players doubted it for has to be among the choices, in place of another bird.
  const other = doubt?.pickedInstead;
  const spare = drawn.findLast((bird) => bird !== taxon.id);
  const choices =
    other === undefined || drawn.includes(other)
      ? drawn
      : drawn.map((bird) => (bird === spare ? other : bird));
  return {
    id,
    sourceUrl,
    imageUrl,
    attribution,
    license,
    crop: crops[0]?.crop ?? null,
    choices,
    traits: listOpenTraits(photo, taxon),
  };
}
