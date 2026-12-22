import type { Confusion, Crop, PhotoTags, Taxon } from './schema';

/*
 * Starting difficulty of a card on the Elo scale (DESIGN.md §4.1, D-030). The points below are
 * rough estimates. Play corrects them, so only their order and approximate size matter.
 */

/** A close, sharp, side view of an unmistakable drake in breeding plumage. */
export const easiestRating = 800;

const confusionPoints: Record<Confusion, number> = { low: 0, medium: 75, high: 150 };

const plumagePoints: Record<PhotoTags['plumage'], number> = {
  breeding: 0,
  unknown: 75,
  eclipse: 150,
  juvenile: 150,
  other: 150,
};
const femalePoints = 100;

const posePoints: Record<PhotoTags['pose'], number> = {
  swimming: 0,
  standing: 0,
  other: 50,
  flying: 125,
};

const viewPoints: Record<PhotoTags['view'], number> = {
  side: 0,
  front: 50,
  back: 50,
  above: 50,
  below: 50,
};

const lightPoints: Record<PhotoTags['light'], number> = {
  good: 0,
  flat: 25,
  low: 100,
  backlit: 125,
};

const distancePoints: Record<PhotoTags['distance'], number> = { close: 0, medium: 75, far: 225 };

/** Points for each visible field mark missing from this many. */
const expectedFieldMarks = 3;
const missingFieldMarkPoints = 25;

/** Rates one card from its photo's tags, its crop, and how easily its taxon is confused. */
export function rateCard(
  tags: PhotoTags,
  crop: Crop | null,
  taxon: Pick<Taxon, 'confusion'>,
): number {
  const isBreedingMale = tags.sex === 'male' && tags.plumage === 'breeding';
  const confusion = isBreedingMale ? taxon.confusion.breedingMale : taxon.confusion.other;
  const missingFieldMarks = Math.max(0, expectedFieldMarks - tags.visibleFieldMarks.length);

  // Females and dull plumages are hard for the same reason, so only the larger one counts. An
  // unknown sex adds nothing, because it often means that the sexes look alike.
  const appearance = Math.max(
    plumagePoints[tags.plumage],
    tags.sex === 'female' ? femalePoints : 0,
  );

  // A crop makes a distant bird larger but not sharper: it takes away at most half the points.
  const distance = distancePoints[tags.distance] * ((1 + (crop?.width ?? 1)) / 2);

  return Math.round(
    easiestRating +
      confusionPoints[confusion] +
      appearance +
      posePoints[tags.pose] +
      viewPoints[tags.view] +
      lightPoints[tags.light] +
      distance +
      missingFieldMarks * missingFieldMarkPoints,
  );
}
