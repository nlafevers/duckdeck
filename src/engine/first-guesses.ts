import type { Confusion, Crop, PhotoTags, Taxon } from '../content/schema';
import type { Subject } from '../content/traits';
import type { Asked, Time } from './difficulty';

/*
 * First guesses about difficulty, in steps (DESIGN.md §4.2, D-045, D-050). They depend on what a
 * question asks: a hen in flight can be a hard species to name and still clearly a hen. Players'
 * answers correct them, so only their order and approximate size matter.
 */

/** What the bird looks like, as far as it matters for difficulty. */
export type Look = 'breeding' | 'hen' | 'eclipse' | 'young' | 'dull' | 'unclear';

export function lookOf({ sex, plumage }: PhotoTags): Look {
  if (plumage === 'eclipse') return 'eclipse';
  if (plumage === 'juvenile') return 'young';
  if (plumage === 'other') return 'dull';
  if (sex === 'female') return 'hen';
  // An unknown sex adds nothing, because it often means that the sexes look alike.
  return plumage === 'unknown' ? 'unclear' : 'breeding';
}

/** For telling each thing about a bird that looks like this. */
const looks: Record<Look, Record<Subject, number>> = {
  breeding: { species: 0, sex: 0, age: 0, eclipse: 0 },
  hen: { species: 0.8, sex: 0.6, age: 1, eclipse: 1.3 },
  eclipse: { species: 1.3, sex: 1.9, age: 1.3, eclipse: 1.7 },
  young: { species: 1.3, sex: 1.7, age: 1.7, eclipse: 1.7 },
  dull: { species: 1.3, sex: 1.3, age: 1.3, eclipse: 1.3 },
  unclear: { species: 0.6, sex: 0.6, age: 1, eclipse: 1.3 },
};

/** How easily the species is taken for another one. */
const confusions: Record<Confusion, number> = { low: 0, medium: 0.6, high: 1.3 };

/* These make everything about a bird harder to tell. */

const poses: Record<PhotoTags['pose'], number> = {
  swimming: 0,
  standing: 0,
  other: 0.4,
  flying: 1,
};

const views: Record<PhotoTags['view'], number> = {
  side: 0,
  front: 0.4,
  back: 0.4,
  above: 0.4,
  below: 0.4,
};

const lights: Record<PhotoTags['light'], number> = {
  good: 0,
  flat: 0.2,
  low: 0.8,
  backlit: 1,
};

const distances: Record<PhotoTags['distance'], number> = { close: 0, medium: 0.6, far: 1.9 };

/** For each visible field mark missing from this many. They count only for the species. */
const expectedFieldMarks = 3;
const missingFieldMark = 0.2;

/**
 * How much harder the average card is than a close, sharp, side view of an unmistakable drake. That
 * makes the average card zero on the scale.
 */
const averageCard = 1.7;

const ways: Record<Asked['way'], number> = {
  both: 0,
  unlike: 0,
  'same-group': 0.6,
  'look-alikes': 1,
  typed: 1.7,
  'typed-with-suggestions': 1.7,
};
/** A glimpse makes a bird about as hard as seeing it in flight. */
const times: Record<Time, number> = { free: 0, timer: 0.4, flush: 1 };

/** The kind of bird: its species, and what this bird of the species looks like. */
export function guessBird(
  tags: PhotoTags,
  { confusion }: Pick<Taxon, 'confusion'>,
  subject: Subject,
): number {
  const look = looks[lookOf(tags)][subject];
  if (subject !== 'species') return look;
  const isBreedingMale = tags.sex === 'male' && tags.plumage === 'breeding';
  return look + confusions[isBreedingMale ? confusion.breedingMale : confusion.other];
}

/** How well the bird can be seen, compared with the average card. */
export function guessView(tags: PhotoTags, crop: Crop | null, subject: Subject): number {
  // A crop makes a distant bird larger but not sharper: it takes away at most half the steps.
  const distance = distances[tags.distance] * ((1 + (crop?.width ?? 1)) / 2);
  const missingFieldMarks =
    subject === 'species' ? Math.max(0, expectedFieldMarks - tags.visibleFieldMarks.length) : 0;
  return (
    poses[tags.pose] +
    views[tags.view] +
    lights[tags.light] +
    distance +
    missingFieldMarks * missingFieldMark -
    averageCard
  );
}

export function guessQuestion({ way, time }: Asked): number {
  return ways[way] + times[time];
}
