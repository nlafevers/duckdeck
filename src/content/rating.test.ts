import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from './fixtures';
import { easiestRating, rateCard } from './rating';
import type { Card, Crop, PhotoTags, Taxon } from './schema';

const wide: Crop = { x: 0, y: 0, width: 0.8, height: 0.8 };
const tight: Crop = { x: 0.4, y: 0.4, width: 0.2, height: 0.2 };
const confusion: Taxon['confusion'] = { breedingMale: 'low', other: 'medium' };

/** Rates a close, sharp, swimming drake in breeding plumage, with some tags changed. */
function rateAll(changes: Partial<PhotoTags> = {}, crop: Crop | null = null): Card['ratings'] {
  const { tags } = makeCuratedPhoto(1);
  const visibleFieldMarks = ['green head', 'white neck ring', 'yellow bill'];
  return rateCard({ ...tags, visibleFieldMarks, ...changes }, crop, {
    confusion,
    group: 'dabbler',
  });
}

/** How hard it is to name the species. */
function rate(changes: Partial<PhotoTags> = {}, crop: Crop | null = null): number {
  return rateAll(changes, crop).species;
}

describe('rateCard', () => {
  it('gives a close, sharp, swimming drake the easiest rating', () => {
    expect(rate()).toBe(easiestRating);
  });

  it('rates a distant, backlit bird in flight much harder than a close drake', () => {
    const hard = rate({ distance: 'far', light: 'backlit', pose: 'flying' });
    expect(hard).toBeGreaterThan(rate() + 400);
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
  ])('rates %s harder', (_, changes) => {
    expect(rate(changes)).toBeGreaterThan(rate());
  });

  it('makes a distant bird easier with a tighter crop, but never as easy as a close one', () => {
    const whole = rate({ distance: 'far' });
    expect(rate({ distance: 'far' }, wide)).toBeLessThan(whole);
    expect(rate({ distance: 'far' }, tight)).toBeLessThan(rate({ distance: 'far' }, wide));
    expect(rate({ distance: 'far' }, tight)).toBeGreaterThan(rate({ distance: 'close' }));
  });

  it('uses the baseline for drakes only for males in breeding plumage', () => {
    const { tags } = makeCuratedPhoto(1);
    const barrows = { group: 'diver', confusion: { breedingMale: 'high', other: 'high' } } as const;
    const drakeOnly = {
      group: 'diver',
      confusion: { breedingMale: 'high', other: 'low' },
    } as const;
    expect(rateCard(tags, null, barrows)).toEqual(rateCard(tags, null, drakeOnly));
    const female: PhotoTags = { ...tags, sex: 'female' };
    expect(rateCard(female, null, barrows).species).toBeGreaterThan(
      rateCard(female, null, drakeOnly).species,
    );
  });

  it('does not rate a bird harder only because its sexes look alike', () => {
    const { tags } = makeCuratedPhoto(1);
    const coot = { group: 'rail', confusion: { breedingMale: 'low', other: 'low' } } as const;
    const unknown = rateCard({ ...tags, sex: 'unknown' }, null, coot);
    expect(unknown).toEqual(rateCard(tags, null, coot));
    expect(unknown).toMatchObject({ sex: null, eclipse: null });
  });

  it('depends on what a question asks', () => {
    // It is easier to see that a bird is a hen than which hen it is.
    const hen = rateAll({ sex: 'female', visibleFieldMarks: [] });
    expect(hen.sex).toBeLessThan(hen.species);
    // A drake in eclipse plumage looks like a hen.
    const eclipse = rateAll({ plumage: 'eclipse' });
    expect(eclipse.sex).toBeGreaterThan(rateAll({ plumage: 'eclipse' }).age ?? 0);
    expect(eclipse.eclipse).toBeGreaterThan(rateAll().eclipse ?? 0);
  });

  it('has no rating for what the tags do not settle', () => {
    expect(rateAll({ sex: 'unknown', age: 'unknown', plumage: 'unknown' })).toMatchObject({
      sex: null,
      age: null,
      eclipse: null,
    });
  });
});
