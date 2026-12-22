import { traits, type Trait, type Traits } from '../content/traits';

interface TraitText {
  topic: string;
  question: string;
  options: { value: string; label: string; /** Used in a sentence. */ phrase: string }[];
}

export const traitTexts: Record<Trait, TraitText> = {
  sex: {
    topic: 'sex',
    question: 'Drake or hen?',
    options: [
      { value: 'drake', label: 'Drake', phrase: 'drake' },
      { value: 'hen', label: 'Hen', phrase: 'hen' },
    ],
  },
  age: {
    topic: 'age',
    question: 'Adult or young?',
    options: [
      { value: 'adult', label: 'Adult', phrase: 'adult' },
      { value: 'young', label: 'Young', phrase: 'young' },
    ],
  },
  eclipse: {
    topic: 'eclipse plumage',
    question: 'Eclipse plumage?',
    options: [
      { value: 'yes', label: 'Yes', phrase: 'in eclipse plumage' },
      { value: 'no', label: 'No', phrase: 'not in eclipse plumage' },
    ],
  },
};

/**
 * Names a bird with its traits, such as "Mallard (hen, adult)". Without a name, only the traits are
 * left, and without those too, the result is empty.
 */
export function describeBird(name: string | null, known: Traits): string {
  const phrases = traits.flatMap(
    (trait) => traitTexts[trait].options.find(({ value }) => value === known[trait])?.phrase ?? [],
  );
  if (name === null) return phrases.join(', ');
  return phrases.length > 0 ? `${name} (${phrases.join(', ')})` : name;
}
