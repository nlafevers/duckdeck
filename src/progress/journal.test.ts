import { describe, expect, it } from 'vitest';
import {
  makeAttempt,
  makeCuratedPhoto,
  makePlayableManifest,
  makeTaxon,
} from '../content/fixtures';
import type { PackManifest, PhotoTags } from '../content/schema';
import type { Attempt } from '../game/attempt';
import {
  badgeId,
  categoriesOf,
  categorize,
  listBadges,
  listJournal,
  listPhotoGaps,
  noAwards,
  recordSpecies,
  updateAwards,
  type Category,
} from './journal';

const adultDrake = makeCuratedPhoto(1).tags;

const tagsOf: Record<Category, Partial<PhotoTags>> = {
  'drake-water': {},
  'drake-flight': { pose: 'flying' },
  'hen-water': { sex: 'female' },
  'hen-flight': { sex: 'female', pose: 'flying' },
  eclipse: { plumage: 'eclipse' },
  young: { sex: 'unknown', age: 'juvenile', plumage: 'juvenile' },
  'adult-water': { sex: 'unknown' },
  'adult-ground': { sex: 'unknown', pose: 'standing' },
  'adult-flight': { sex: 'unknown', pose: 'flying' },
};

/** A pack with three photos of every kind that each species needs. The photo ID is the card ID. */
function makeFullManifest(): PackManifest {
  const small = makePlayableManifest();
  const [template] = small.photos;
  if (!template) throw new Error('The fixture has no photos');
  const photos = small.taxa.flatMap((taxon) =>
    categoriesOf(taxon).flatMap((category) =>
      [1, 2, 3].map((number) => ({
        ...template,
        id: `${taxon.id}-${category}-${String(number)}`,
        taxon: taxon.id,
        tags: { ...adultDrake, ...tagsOf[category] },
      })),
    ),
  );
  const cards = photos.map(({ id }) => ({ id, photo: id, crop: null }));
  return { ...small, photos, cards };
}

const manifest = makeFullManifest();

/** One right answer to every photo of these species. */
function knowAll(...taxa: string[]): Attempt[] {
  return manifest.photos
    .filter(({ taxon }) => taxa.includes(taxon))
    .map(({ id, taxon }) => makeAttempt({ card: id, taxon }));
}

function awardsFor(attempts: Attempt[], earlier = noAwards) {
  return updateAwards(earlier, recordSpecies(attempts, [manifest]), [manifest]);
}

describe('categorize', () => {
  it('sorts photos by plumage, and by water or flight', () => {
    const duck = { group: 'dabbler', hasEclipse: true } as const;
    for (const category of categoriesOf(duck)) {
      expect(categorize({ ...adultDrake, ...tagsOf[category] }, duck)).toBe(category);
    }
  });

  it.each(['goose', 'loon', 'grebe', 'auk'] as const)(
    'asks for adults on the water, but not for the sex, in the %s group',
    (group) => {
      const taxon = { group, hasEclipse: false };
      expect(categoriesOf(taxon)).toEqual(['adult-water', 'adult-flight', 'young']);
      expect(categorize({ ...adultDrake, sex: 'unknown' }, taxon)).toBe('adult-water');
      expect(categorize({ ...adultDrake, sex: 'unknown', pose: 'standing' }, taxon)).toBeNull();
    },
  );

  it.each(['crane', 'heron', 'pelican', 'rail', 'shorebird', 'cormorant'] as const)(
    'counts land and water as one for the %s group',
    (group) => {
      const taxon = { group, hasEclipse: false };
      const adult = { ...adultDrake, sex: 'unknown' } as const;
      expect(categoriesOf(taxon)).toEqual(['adult-ground', 'adult-flight', 'young']);
      expect(categorize({ ...adult, pose: 'standing' }, taxon)).toBe('adult-ground');
      expect(categorize({ ...adult, pose: 'swimming' }, taxon)).toBe('adult-ground');
      expect(categorize({ ...adult, pose: 'flying' }, taxon)).toBe('adult-flight');
      expect(categorize({ ...adult, pose: 'other' }, taxon)).toBeNull();
    },
  );

  it('does not ask for eclipse plumage where drakes look the same all year', () => {
    const scoter = { group: 'sea-duck', hasEclipse: false } as const;
    expect(categoriesOf(scoter)).toEqual([
      'drake-water',
      'drake-flight',
      'hen-water',
      'hen-flight',
      'young',
    ]);
    expect(categorize(adultDrake, scoter)).toBe('drake-water');
  });

  it.each<[string, Partial<PhotoTags>]>([
    ['a bird on land', { pose: 'standing' }],
    ['a pair', { sex: 'mixed' }],
    ['a bird of unknown age', { sex: 'female', age: 'unknown' }],
  ])('leaves out %s', (_, tags) => {
    expect(
      categorize({ ...adultDrake, ...tags }, { group: 'dabbler', hasEclipse: true }),
    ).toBeNull();
  });
});

describe('species streaks', () => {
  it('count right answers in a row, and end with a miss', () => {
    const streakAfter = (...results: boolean[]) =>
      recordSpecies(
        results.map((right) => makeAttempt({ given: right ? 'mallard' : 'american-coot' })),
        [manifest],
      ).get('mallard')?.streak;
    expect(streakAfter(true, true, true)).toBe(3);
    expect(streakAfter(true, true, false)).toBe(0);
    expect(streakAfter(true, false, true, true)).toBe(2);
  });

  it('go on when only another part of the answer was wrong', () => {
    const partly = makeAttempt();
    partly.parts.push({
      subject: 'sex',
      way: 'both',
      choices: ['drake', 'hen'],
      expected: 'hen',
      given: 'drake',
      points: 0,
    });
    expect(recordSpecies([partly, partly], [manifest]).get('mallard')?.streak).toBe(2);
  });
});

describe('mastering a species', () => {
  it('takes three photos of every kind', () => {
    const all = knowAll('mallard');
    expect(all).toHaveLength(18);
    expect(awardsFor(all).mastered).toEqual(['mallard']);
    for (let missing = 0; missing < all.length; missing++) {
      expect(awardsFor(all.filter((_, index) => index !== missing)).mastered).toEqual([]);
    }
  });

  it('does not count the same photo twice, or wrong answers', () => {
    const [first, ...others] = knowAll('mallard');
    const [second] = others;
    if (!first || !second) throw new Error('The pack has too few photos');
    expect(awardsFor([second, ...others]).mastered).toEqual([]);
    const miss = makeAttempt({ card: first.card, given: 'american-coot' });
    expect(awardsFor([miss, ...others]).mastered).toEqual([]);
  });

  describe('after a miss', () => {
    const photosOf = (category: string) =>
      knowAll('mallard').filter(({ card }) => card.startsWith(`mallard-${category}-`));
    const drakes = photosOf('drake-water');
    const hens = photosOf('hen-water');
    const missOn = ([attempt]: Attempt[]) => {
      if (!attempt) throw new Error('The pack has too few photos');
      return makeAttempt({ card: attempt.card, given: 'american-coot' });
    };
    const countAfter = (attempts: Attempt[], category: Category) =>
      recordSpecies(attempts, [manifest]).get('mallard')?.known.get(category)?.size ?? 0;

    it('starts that kind over, and no other', () => {
      const attempts = [...drakes.slice(0, 2), ...hens.slice(0, 2), missOn(drakes)];
      expect(countAfter(attempts, 'drake-water')).toBe(0);
      expect(countAfter(attempts, 'hen-water')).toBe(2);
      expect(countAfter([...attempts, ...drakes], 'drake-water')).toBe(3);
    });

    it('starts over for "I don’t know" too', () => {
      const [first] = drakes;
      if (!first) throw new Error('The pack has too few photos');
      const unsure = makeAttempt({ card: first.card, given: null });
      expect(countAfter([...drakes.slice(0, 2), unsure], 'drake-water')).toBe(0);
    });

    it('keeps a kind that was finished before', () => {
      expect(countAfter([...drakes, missOn(drakes)], 'drake-water')).toBe(3);
      expect(awardsFor([...drakes, missOn(drakes), ...knowAll('mallard')]).mastered).toEqual([
        'mallard',
      ]);
    });
  });

  it('lasts, even when the answers no longer show it', () => {
    const awards = { ...noAwards, mastered: ['mallard'], badges: ['east/dabbler'] };
    expect(awardsFor([], awards).mastered).toEqual(['mallard']);
    expect(awardsFor([], awards).badges).toContain('east/dabbler');
  });
});

describe('badges', () => {
  it('cover each species group in each flyway where it occurs', () => {
    const badges = new Map(listBadges([manifest]).map(({ id, species }) => [id, species]));
    expect(badges.get(badgeId('east', 'dabbler'))).toEqual(['mallard', 'wood-duck']);
    expect(badges.get(badgeId('west', 'dabbler'))).toEqual(['mallard']);
  });

  it('are earned flyway by flyway', () => {
    expect(awardsFor(knowAll('mallard')).badges).toEqual(['west/dabbler']);
    expect(awardsFor(knowAll('mallard', 'wood-duck')).badges.sort()).toEqual([
      'east/dabbler',
      'west/dabbler',
    ]);
  });
});

describe('listJournal', () => {
  it('shows how far the player is with each species and badge', () => {
    const records = recordSpecies(knowAll('mallard').slice(0, 4), [manifest]);
    const journal = listJournal([manifest], records, noAwards);
    const dabblers = journal.find(({ group }) => group === 'dabbler');
    expect(dabblers?.species[0]).toMatchObject({
      mastered: false,
      streak: 4,
      hasEnoughPhotos: true,
      categories: [
        { category: 'drake-water', known: 3 },
        { category: 'drake-flight', known: 1 },
        { known: 0 },
        { known: 0 },
        { known: 0 },
        { known: 0 },
      ],
    });
    expect(dabblers?.badges.map(({ total, earned }) => [total, earned])).toEqual([
      [2, false],
      [1, false],
    ]);
  });

  it('says when the pack has too few photos to master a species', () => {
    const [group] = listJournal([makePlayableManifest()], new Map(), noAwards);
    expect(group?.species[0]?.hasEnoughPhotos).toBe(false);
  });
});

describe('listPhotoGaps', () => {
  const taxon = makeTaxon('mallard');
  const drake = makeCuratedPhoto(1);
  const drakes = [drake, makeCuratedPhoto(2), makeCuratedPhoto(3)];

  it('counts how many photos of each kind are missing', () => {
    const gaps = listPhotoGaps([drake, { tags: { ...drake.tags, pose: 'flying' } }], taxon);
    expect(gaps[0]).toEqual({ category: 'drake-water', missing: 2 });
    expect(gaps[1]).toEqual({ category: 'drake-flight', missing: 2 });
    expect(gaps).toHaveLength(6);
  });

  it('leaves out kinds with enough photos, and eclipse where drakes have none', () => {
    const gaps = listPhotoGaps(drakes, { ...taxon, hasEclipse: false });
    expect(gaps.map(({ category }) => category)).toEqual([
      'drake-flight',
      'hen-water',
      'hen-flight',
      'young',
    ]);
  });
});
