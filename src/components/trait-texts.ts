import { otherForm, type Taxon } from '../content/schema';
import { traits, type Trait, type Traits } from '../content/traits';

interface TraitText {
  question: string;
  options: { value: string; label: string; /** Used in a sentence. */ phrase: string }[];
}

/** What a question about the trait is about. */
export const traitTopics: Record<Trait, string> = {
  form: 'kind',
  sex: 'sex',
  age: 'age',
  eclipse: 'eclipse plumage',
};

type Named = Pick<Taxon, 'commonName' | 'forms'>;

function describeForms({ commonName, forms }: Named): TraitText {
  const listed = forms?.listed ?? [];
  const options = listed.map(({ id, shortName }) => ({
    value: id,
    label: shortName,
    phrase: shortName,
  }));
  if (forms?.hasOthers) {
    const [only, ...more] = listed;
    options.push(
      only && more.length === 0
        ? {
            value: otherForm,
            label: `Not a ${only.shortName}`,
            phrase: `not a ${only.shortName}`,
          }
        : { value: otherForm, label: 'Another kind', phrase: 'another kind' },
    );
  }
  return { question: `Which kind of ${commonName}?`, options };
}

/** How the app asks about a trait of a species. */
export function describeTrait(trait: Trait, taxon: Named): TraitText {
  switch (trait) {
    case 'form':
      return describeForms(taxon);
    case 'sex':
      return {
        question: 'Drake or hen?',
        options: [
          { value: 'drake', label: 'Drake', phrase: 'drake' },
          { value: 'hen', label: 'Hen', phrase: 'hen' },
        ],
      };
    case 'age':
      return {
        question: 'Adult or young?',
        options: [
          { value: 'adult', label: 'Adult', phrase: 'adult' },
          { value: 'young', label: 'Young', phrase: 'young' },
        ],
      };
    case 'eclipse':
      return {
        question: 'Eclipse plumage?',
        options: [
          { value: 'yes', label: 'Yes', phrase: 'in eclipse plumage' },
          { value: 'no', label: 'No', phrase: 'not in eclipse plumage' },
        ],
      };
  }
}

/**
 * Names a bird with its traits, such as "Mallard (hen, adult)". Without a name, only the traits are
 * left, and without those too, the result is empty.
 *
 * @param taxon The species whose forms the traits can name.
 */
export function describeBird(name: string | null, known: Traits, taxon: Named): string {
  const phrases = traits.flatMap(
    (trait) =>
      describeTrait(trait, taxon).options.find(({ value }) => value === known[trait])?.phrase ?? [],
  );
  if (name === null) return phrases.join(', ');
  return phrases.length > 0 ? `${name} (${phrases.join(', ')})` : name;
}
