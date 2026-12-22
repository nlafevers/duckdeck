import type { Card, Confusion, Crop, PhotoTags, Taxon } from './schema';
import { readTraits, type Subject, type Trait } from './traits';

/*
 * Starting difficulty of a card on the Elo scale (DESIGN.md §4.1, D-030, D-034). It depends on
 * what a question asks: a hen in flight can be a hard species to name and still clearly a hen. The
 * points below are rough estimates. Play corrects them, so only their order and approximate size
 * matter.
 */

/** A close, sharp, side view of an unmistakable drake in breeding plumage. */
export const easiestRating = 800;

const confusionPoints: Record<Confusion, number> = { low: 0, medium: 75, high: 150 };

/** What the bird looks like, as far as it matters for difficulty. */
type Look = 'breeding' | 'hen' | 'eclipse' | 'young' | 'dull' | 'unclear';

/** Points for telling each thing about a bird that looks like this. */
const lookPoints: Record<Look, Record<Subject, number>> = {
  breeding: { species: 0, sex: 0, age: 0, eclipse: 0 },
  hen: { species: 100, sex: 75, age: 125, eclipse: 150 },
  eclipse: { species: 150, sex: 225, age: 150, eclipse: 200 },
  young: { species: 150, sex: 200, age: 200, eclipse: 200 },
  dull: { species: 150, sex: 150, age: 150, eclipse: 150 },
  unclear: { species: 75, sex: 75, age: 125, eclipse: 150 },
};

function lookOf({ sex, plumage }: PhotoTags): Look {
  if (plumage === 'eclipse') return 'eclipse';
  if (plumage === 'juvenile') return 'young';
  if (plumage === 'other') return 'dull';
  if (sex === 'female') return 'hen';
  // An unknown sex adds nothing, because it often means that the sexes look alike.
  return plumage === 'unknown' ? 'unclear' : 'breeding';
}

/* These make everything about a bird harder to tell. */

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

/** Points for each visible field mark missing from this many. They count only for the species. */
const expectedFieldMarks = 3;
const missingFieldMarkPoints = 25;

/** Rates one card from its photo's tags, its crop, and how easily its taxon is confused. */
export function rateCard(
  tags: PhotoTags,
  crop: Crop | null,
  taxon: Pick<Taxon, 'confusion' | 'group'>,
): Card['ratings'] {
  const isBreedingMale = tags.sex === 'male' && tags.plumage === 'breeding';
  const confusion = isBreedingMale ? taxon.confusion.breedingMale : taxon.confusion.other;
  const missingFieldMarks = Math.max(0, expectedFieldMarks - tags.visibleFieldMarks.length);
  const speciesPoints = confusionPoints[confusion] + missingFieldMarks * missingFieldMarkPoints;

  // A crop makes a distant bird larger but not sharper: it takes away at most half the points.
  const distance = distancePoints[tags.distance] * ((1 + (crop?.width ?? 1)) / 2);
  const viewing =
    easiestRating +
    posePoints[tags.pose] +
    viewPoints[tags.view] +
    lightPoints[tags.light] +
    distance;

  const look = lookPoints[lookOf(tags)];
  const known = readTraits(tags, taxon);
  const rateTrait = (trait: Trait) =>
    known[trait] === undefined ? null : Math.round(viewing + look[trait]);
  return {
    species: Math.round(viewing + look.species + speciesPoints),
    sex: rateTrait('sex'),
    age: rateTrait('age'),
    eclipse: rateTrait('eclipse'),
  };
}
