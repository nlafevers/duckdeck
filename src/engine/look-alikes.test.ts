import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { seededRandom, shuffle } from '../game/random';
import { askSpecies, makeEngineCard } from './fixtures';
import { applyLookAlikeChanges, findLookAlikeChanges, weighPairs } from './look-alikes';
import type { CountedPart } from './shared-answers';

const group = 'diver';
const birds = [
  makeTaxon('greater-scaup', { group, lookAlikes: ['lesser-scaup', 'redhead'] }),
  makeTaxon('lesser-scaup', { group, lookAlikes: ['greater-scaup'] }),
  makeTaxon('redhead', { group, lookAlikes: ['greater-scaup'] }),
  makeTaxon('canvasback', { group }),
  makeTaxon('bufflehead', { group }),
  makeTaxon('mallard', { group: 'dabbler' }),
  makeTaxon('coot', { group: 'rail' }),
];
const [shown] = birds;
const card = makeEngineCard('photo', { taxon: shown ?? makeTaxon('none') });

function answer(player: number, given: string | null, choices: string[] = []): CountedPart {
  return {
    player: String(player),
    card,
    asked: askSpecies(choices.length > 0 ? 'look-alikes' : 'typed'),
    choices,
    given,
    right: given === card.taxon.id,
    skill: 2,
    memory: 0,
  };
}

const times = (count: number, make: (index: number) => CountedPart) =>
  Array.from({ length: count }, (_, index) => make(index));

/** Players who have named each of these birds right once. */
const practicing = (count: number, taxa = birds) =>
  taxa.flatMap((taxon) =>
    times(count, (index) => ({
      ...answer(index, taxon.id),
      card: makeEngineCard(taxon.id, { taxon }),
      right: true,
    })),
  );

const nothing = { added: [], removed: [] };

describe('findLookAlikeChanges', () => {
  it('keeps the hand-made lists without answers, or when nobody is wrong', () => {
    expect(findLookAlikeChanges([], birds)).toEqual(nothing);
    const answers = times(50, (index) => answer(index, index % 2 ? 'greater-scaup' : null));
    expect(findLookAlikeChanges(answers, birds)).toEqual(nothing);
  });

  it('adds a bird that several players take the bird in the photo for', () => {
    const answers = [...practicing(8), ...times(8, (index) => answer(index, 'canvasback'))];
    expect(findLookAlikeChanges(answers, birds).added).toEqual([['canvasback', 'greater-scaup']]);
  });

  it('does not add a bird because of a few players, however often they are wrong', () => {
    const answers = [...practicing(4), ...times(80, (index) => answer(index % 4, 'canvasback'))];
    expect(findLookAlikeChanges(answers, birds)).toEqual(nothing);
  });

  it('does not add a bird that a few wrong answers could make look mixed up by chance', () => {
    const wrong = ['bufflehead', 'lesser-scaup', 'redhead', 'lesser-scaup', 'redhead'];
    const answers = times(30, (index) => answer(index, wrong[index % wrong.length] ?? null));
    expect(findLookAlikeChanges([...practicing(30), ...answers], birds).added).toEqual([]);
  });

  it('keeps a look-alike that no player types because they do not practice its pack', () => {
    const answers = times(40, (index) => answer(index, 'lesser-scaup'));
    const others = birds.filter(({ id }) => id !== 'redhead');
    expect(findLookAlikeChanges([...practicing(40, others), ...answers], birds)).toEqual(nothing);
    expect(findLookAlikeChanges([...practicing(40), ...answers], birds).removed).toEqual([
      ['greater-scaup', 'redhead'],
    ]);
  });

  it('removes a look-alike that players hardly ever pick', () => {
    const choices = ['greater-scaup', 'lesser-scaup', 'redhead', 'canvasback', 'bufflehead'];
    const answers = times(40, (index) => answer(index, 'lesser-scaup', choices));
    expect(findLookAlikeChanges(answers, birds).removed).toEqual([['greater-scaup', 'redhead']]);
  });

  it('does not add a bird only because players had nothing else to pick from', () => {
    const answers = times(60, (index) =>
      answer(index, index % 2 ? 'mallard' : 'coot', ['greater-scaup', 'mallard', 'coot']),
    );
    expect(findLookAlikeChanges(answers, birds).added).toEqual([]);
  });

  it('finds how likely players really are to mix birds up, whatever they were offered', () => {
    const random = seededRandom(5);
    const real = new Map([
      ['lesser-scaup', 1],
      ['redhead', 0.1],
      ['canvasback', 1.5],
      ['bufflehead', 0.2],
      ['mallard', 0.05],
      ['coot', 0.05],
    ]);
    const wrong = times(400, (index) => {
      const isTyped = index % 2 === 0;
      const offered = isTyped ? [...real.keys()] : shuffle([...real.keys()], random).slice(0, 3);
      const total = offered.reduce((sum, id) => sum + (real.get(id) ?? 0), 0);
      let left = random() * total;
      const given = offered.find((id) => (left -= real.get(id) ?? 0) <= 0) ?? 'coot';
      return answer(index, given, isTyped ? [] : [...offered, 'greater-scaup']);
    });
    const answers = [...practicing(400), ...wrong];
    const weights = weighPairs(answers, birds);
    const compared = (id: string) =>
      (weights.get(['greater-scaup', id].sort().join(' '))?.value ?? 0) /
      (weights.get('greater-scaup lesser-scaup')?.value ?? 1);
    expect(compared('canvasback')).toBeGreaterThan(1.1);
    expect(compared('canvasback')).toBeLessThan(2);
    expect(compared('redhead')).toBeLessThan(0.25);
    expect(findLookAlikeChanges(answers, birds)).toEqual({
      added: [['canvasback', 'greater-scaup']],
      removed: [['greater-scaup', 'redhead']],
    });
  });
});

it('changes the list of both birds of a pair', () => {
  const changes = {
    added: [['canvasback', 'greater-scaup']],
    removed: [['greater-scaup', 'redhead']],
  } as const;
  const listFor = (id: string) =>
    applyLookAlikeChanges(birds.find((bird) => bird.id === id) ?? makeTaxon(id), changes);
  expect(listFor('greater-scaup')).toEqual(['lesser-scaup', 'canvasback']);
  expect(listFor('canvasback')).toEqual(['greater-scaup']);
  expect(listFor('redhead')).toEqual([]);
  expect(listFor('mallard')).toEqual([]);
});
