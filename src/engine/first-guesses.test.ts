import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from '../content/fixtures';
import type { Crop, PhotoTags, Taxon } from '../content/schema';
import type { Subject } from '../content/traits';
import { guessBird, guessView } from './first-guesses';

const wide: Crop = { x: 0, y: 0, width: 0.8, height: 0.8 };
const tight: Crop = { x: 0.4, y: 0.4, width: 0.2, height: 0.2 };
const confused: Taxon['confusion'] = { breedingMale: 'low', other: 'medium' };
const { tags } = makeCuratedPhoto(1);
const visibleFieldMarks = ['green head', 'white neck ring', 'yellow bill'];

interface GuessOptions {
  crop?: Crop | null;
  subject?: Subject;
  confusion?: Taxon['confusion'];
}

/** Rates a close, sharp, swimming drake in breeding plumage, with some tags changed. */
function guess(
  changes: Partial<PhotoTags> = {},
  { crop = null, subject = 'species', confusion = confused }: GuessOptions = {},
): number {
  const all = { ...tags, visibleFieldMarks, ...changes };
  return guessBird(all, { confusion }, subject) + guessView(all, crop, subject);
}

describe('first guesses', () => {
  it('put the easiest card below average, and a distant, backlit bird in flight far above', () => {
    expect(guess()).toBeLessThan(-1);
    expect(guess({ distance: 'far', light: 'backlit', pose: 'flying' })).toBeGreaterThan(1.5);
  });

  it.each<[string, Partial<PhotoTags>]>([
    ['a female', { sex: 'female' }],
    ['eclipse plumage', { plumage: 'eclipse' }],
    ['a juvenile', { plumage: 'juvenile' }],
    ['flight', { pose: 'flying' }],
    ['a view from behind', { view: 'back' }],
    ['low light', { light: 'low' }],
    ['a medium distance', { distance: 'medium' }],
    ['few visible field marks', { visibleFieldMarks: [] }],
  ])('rate %s harder', (_, changes) => {
    expect(guess(changes)).toBeGreaterThan(guess());
  });

  it('make a distant bird easier with a tighter crop, but never as easy as a close one', () => {
    const far = { distance: 'far' } as const;
    expect(guess(far, { crop: wide })).toBeLessThan(guess(far));
    expect(guess(far, { crop: tight })).toBeLessThan(guess(far, { crop: wide }));
    expect(guess(far, { crop: tight })).toBeGreaterThan(guess());
  });

  it('use the baseline for drakes only for males in breeding plumage', () => {
    const both = { confusion: { breedingMale: 'high', other: 'high' } } as const;
    const drakeOnly = { confusion: { breedingMale: 'high', other: 'low' } } as const;
    expect(guess({}, both)).toBe(guess({}, drakeOnly));
    expect(guess({ sex: 'female' }, both)).toBeGreaterThan(guess({ sex: 'female' }, drakeOnly));
  });

  it('do not rate a bird harder only because its sexes look alike', () => {
    const coot = { confusion: { breedingMale: 'low', other: 'low' } } as const;
    expect(guess({ sex: 'unknown' }, coot)).toBe(guess({}, coot));
  });

  it('depend on what a question asks', () => {
    // It is easier to see that a bird is a hen than which hen it is.
    const hen: Partial<PhotoTags> = { sex: 'female', visibleFieldMarks: [] };
    expect(guess(hen, { subject: 'sex' })).toBeLessThan(guess(hen));
    // A drake in eclipse plumage looks like a hen.
    const eclipse = { plumage: 'eclipse' } as const;
    expect(guess(eclipse, { subject: 'sex' })).toBeGreaterThan(guess(eclipse, { subject: 'age' }));
    expect(guess(eclipse, { subject: 'eclipse' })).toBeGreaterThan(
      guess({}, { subject: 'eclipse' }),
    );
  });
});
