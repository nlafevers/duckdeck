import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import type { Taxon } from '../content/schema';
import { makeEngineCard } from './fixtures';
import { buildLearningDeck } from './learning-deck';

function build(taxa: readonly Taxon[]) {
  return buildLearningDeck({
    taxa: taxa.map((taxon) => ({ taxon, weight: 1 })),
    cards: taxa.slice(0, 1).map((taxon) => makeEngineCard('card', { taxon })),
  });
}

function waysOf(taxa: readonly Taxon[]): string[] {
  const [bird] = build(taxa);
  return (bird?.cards[0]?.species ?? []).map(({ asked, choiceCount }) =>
    choiceCount > 0 ? `${asked.way} ${String(choiceCount)}` : asked.way,
  );
}

const scaup = makeTaxon('lesser-scaup', { group: 'diver', lookAlikes: ['greater-scaup'] });
const divers = ['greater-scaup', 'redhead', 'canvasback', 'ring-necked-duck', 'tufted-duck'].map(
  (id) => makeTaxon(id, { group: 'diver' }),
);
const dabblers = ['mallard', 'gadwall', 'wigeon'].map((id) => makeTaxon(id));

describe('buildLearningDeck', () => {
  it('leaves out birds without photos', () => {
    expect(build([scaup, ...divers]).map(({ taxon }) => taxon.id)).toEqual(['lesser-scaup']);
  });

  it('offers only ways of asking that the deck has wrong answers for', () => {
    expect(waysOf([scaup, ...divers, ...dabblers])).toEqual([
      'unlike 3',
      'unlike 4',
      'same-group 4',
      'look-alikes 6',
      'typed',
    ]);
    expect(waysOf([scaup, ...dabblers.slice(1)])).toEqual(['unlike 3', 'typed']);
    expect(waysOf([scaup, ...divers])).toEqual(['same-group 4', 'look-alikes 6', 'typed']);
    expect(waysOf([scaup, ...divers.slice(1), ...dabblers])).not.toContain('look-alikes 6');
  });

  it('asks about sex, age, and plumage as far as the tags settle them', () => {
    const [bird] = build([scaup]);
    expect(bird?.cards[0]?.traits.map(({ asked }) => asked.subject)).toEqual([
      'sex',
      'age',
      'eclipse',
    ]);
  });
});
