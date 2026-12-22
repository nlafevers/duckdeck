import type { PhotoTags, SpeciesGroup, Taxon } from './schema';

/* What can be told about a bird besides its species, worked out from a photo's tags. */

export const traits = ['sex', 'age', 'eclipse'] as const;
export type Trait = (typeof traits)[number];

/** Something a question can ask about a bird. */
export type Subject = 'species' | Trait;

export interface Traits {
  sex?: 'drake' | 'hen';
  age?: 'adult' | 'young';
  /** Whether the bird is a drake in eclipse plumage. */
  eclipse?: 'yes' | 'no';
}

/** Groups whose drakes and hens look alike, and that have no eclipse plumage. */
const alikeGroups: readonly SpeciesGroup[] = [
  'whistling-duck',
  'goose',
  'swan',
  'crane',
  'rail',
  'shorebird',
];

export function sexesLookAlike({ group }: Pick<Taxon, 'group'>): boolean {
  return alikeGroups.includes(group);
}

/** The traits that a photo's tags settle. A question can ask only about these. */
export function readTraits({ sex, age, plumage }: PhotoTags, taxon: Pick<Taxon, 'group'>): Traits {
  const result: Traits = {};
  if (age === 'juvenile' || plumage === 'juvenile') result.age = 'young';
  else if (age === 'adult') result.age = 'adult';
  if (sexesLookAlike(taxon)) return result;

  if (sex === 'male') result.sex = 'drake';
  else if (sex === 'female') result.sex = 'hen';
  if (plumage === 'eclipse') result.eclipse = 'yes';
  else if (sex === 'female' || result.age === 'young' || plumage === 'breeding') {
    result.eclipse = 'no';
  }
  return result;
}
