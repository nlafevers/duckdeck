import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import type { Taxon } from '../content/schema';
import { makeEngineCard } from './fixtures';
import { buildLearningDeck } from './learning-deck';

function build(taxa: readonly Taxon[], distantLookAlikes: readonly Taxon[] = []) {
  return buildLearningDeck({
    taxa: taxa.map((taxon) => ({ taxon, weight: 1 })),
    cards: taxa.slice(0, 1).map((taxon) => makeEngineCard('card', { taxon })),
    distantLookAlikes,
  });
}

function waysOf(taxa: readonly Taxon[], distantLookAlikes?: readonly Taxon[]): string[] {
  const [bird] = build(taxa, distantLookAlikes);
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
    expect(waysOf([scaup, ...divers.slice(1), ...dabblers])).not.toContain('look-alikes 6');
  });

  it('offers three choices to beginners, even when every bird is alike', () => {
    const alike = ['same-group 3', 'same-group 4', 'look-alikes 6', 'typed'];
    expect(waysOf([scaup, ...divers])).toEqual(alike);
    // Three divers and one dabbler: neither has enough birds of a kind.
    expect(waysOf([scaup, ...divers.slice(1, 3), ...dabblers.slice(0, 1)])).toEqual([
      'same-group 3',
      'same-group 4',
      'typed',
    ]);
  });

  it('counts choices as harder when a look-alike from another flyway joins them', () => {
    const [distant, ...others] = divers;
    if (!distant) throw new Error('There are no divers');
    const birds = [scaup, ...others, ...dabblers];
    expect(waysOf(birds)).toContain('unlike 3');
    expect(waysOf(birds, [distant])).toEqual([
      'same-group 3',
      'same-group 4',
      'look-alikes 6',
      'typed',
    ]);
    // It joins only for the birds that it resembles.
    expect(waysOf([...dabblers, scaup, ...others], [distant])).toContain('unlike 3');
  });

  it('says whether names are suggested while typing', () => {
    const deck = buildLearningDeck(
      { taxa: [{ taxon: scaup, weight: 1 }], cards: [makeEngineCard('card', { taxon: scaup })] },
      { suggestNames: true },
    );
    expect(deck[0]?.cards[0]?.species.map(({ asked }) => asked.way)).toEqual([
      'typed-with-suggestions',
    ]);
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
