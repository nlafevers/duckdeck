import { otherForm, type PhotoTags, type SpeciesGroup, type Taxon } from './schema';

/* What can be told about a bird besides its species, worked out from a photo's tags. */

/** In the order that questions ask about them. */
export const traits = ['form', 'sex', 'age', 'eclipse'] as const;
export type Trait = (typeof traits)[number];

/** Something a question can ask about a bird. */
export type Subject = 'species' | Trait;

export interface Traits {
  /** The ID of a form, such as the Dusky Canada Goose, or "other" (D-076). */
  form?: string;
  sex?: 'drake' | 'hen';
  age?: 'adult' | 'young';
  /** Whether the bird is a drake in eclipse plumage. */
  eclipse?: 'yes' | 'no';
}

/** Groups whose drakes and hens look alike. */
const alikeGroups: readonly SpeciesGroup[] = [
  'whistling-duck',
  'goose',
  'swan',
  'crane',
  'heron',
  'pelican',
  'rail',
  'shorebird',
  'loon',
  'grebe',
  'cormorant',
  'auk',
];

/** What has to be known about a taxon to tell which traits its photos settle. */
export type TraitTaxon = Pick<Taxon, 'group' | 'hasEclipse' | 'forms'>;

export function sexesLookAlike({ group }: Pick<Taxon, 'group'>): boolean {
  return alikeGroups.includes(group);
}

/** The possible answers about a trait, in the order shown. */
export function listTraitValues(trait: Trait, { forms }: Pick<Taxon, 'forms'>): readonly string[] {
  switch (trait) {
    case 'form':
      if (!forms) return [];
      return [...forms.listed.map(({ id }) => id), ...(forms.hasOthers ? [otherForm] : [])];
    case 'sex':
      return ['drake', 'hen'];
    case 'age':
      return ['adult', 'young'];
    case 'eclipse':
      return ['yes', 'no'];
  }
}

/** The traits that a photo's tags settle. A question can ask only about these. */
export function readTraits({ sex, age, plumage, form }: PhotoTags, taxon: TraitTaxon): Traits {
  const result: Traits = {};
  if (form !== undefined) result.form = form;
  if (age === 'juvenile' || plumage === 'juvenile') result.age = 'young';
  else if (age === 'adult') result.age = 'adult';
  if (sexesLookAlike(taxon)) return result;

  if (sex === 'male') result.sex = 'drake';
  else if (sex === 'female') result.sex = 'hen';
  if (!taxon.hasEclipse) return result;
  if (plumage === 'eclipse') result.eclipse = 'yes';
  else if (sex === 'female' || result.age === 'young' || plumage === 'breeding') {
    result.eclipse = 'no';
  }
  return result;
}
