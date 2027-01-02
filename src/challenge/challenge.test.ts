import { describe, expect, it } from 'vitest';
import { makeDeck, makeTaxon } from '../content/fixtures';
import type { LookAlikeGroup } from '../content/schema';
import { createPlayer } from '../engine/player';
import {
  createChallenge,
  defaultChallenge,
  listBirdSets,
  type BirdSet,
  type ChallengeSettings,
} from './challenge';
import { seededRandom } from '../game/random';

const deck = makeDeck();
const groups: LookAlikeGroup[] = [
  { id: 'woodies', name: 'Wood ducks', taxa: ['wood-duck', 'missing-duck'] },
  { id: 'strangers', name: 'Strangers', taxa: ['missing-duck', 'other-duck'] },
  { id: 'loners', name: 'Loners', taxa: ['redhead', 'missing-duck'] },
];
const sets = listBirdSets(deck, groups);

function setOf(id: string): BirdSet {
  const set = sets.find((entry) => entry.id === id);
  if (!set) throw new Error(`There is no set ${id}`);
  return set;
}

/** Twelve more dabblers, so that not all birds fit among the choices. */
const large: BirdSet = {
  ...setOf('all'),
  taxa: [
    ...setOf('all').taxa,
    ...Array.from({ length: 12 }, (_, index) => makeTaxon(`dabbler-${String(index)}`)),
  ],
};

function play(
  set: BirdSet,
  settings: Partial<ChallengeSettings> = {},
  { length = 10, suggestNames = false, player = createPlayer() } = {},
) {
  return Array.from({ length: 30 }, (_, seed) =>
    createChallenge(
      deck,
      set,
      { ...defaultChallenge, ...settings },
      { length, player, suggestNames, random: seededRandom(seed) },
    ),
  );
}

describe('listBirdSets', () => {
  it('adds the look-alikes of a group, and leaves out groups that cannot fill a round', () => {
    expect(sets.map(({ id }) => id)).toEqual(['all', 'woodies']);
    expect(setOf('woodies').taxa.map(({ id }) => id)).toEqual(['mallard', 'wood-duck']);
    expect(setOf('woodies').photoCount).toBe(6);
  });

  it('offers rare birds when the deck has some', () => {
    const taxa = deck.taxa.map((entry) =>
      entry.taxon.id === 'mallard' ? { ...entry, weight: 1 } : entry,
    );
    const rare = listBirdSets({ ...deck, taxa }, []).find(({ id }) => id === 'rare');
    // Ruddy Ducks are rare in both flyways of the fixture.
    expect(rare?.taxa.map(({ id }) => id)).toEqual(['mallard', 'wood-duck', 'ruddy-duck']);
  });
});

describe('createChallenge', () => {
  it('shows every photo once, and makes a shorter round when there are too few', () => {
    for (const round of play(setOf('woodies'))) {
      expect(round).toHaveLength(6);
      expect(new Set(round.map(({ card }) => card.photo)).size).toBe(6);
    }
  });

  it('offers all birds of a small set, in the same order, even to players who type', () => {
    for (const { choices, parts } of play(setOf('woodies'), { answerBy: 'typed' }).flat()) {
      expect(choices.map(({ id }) => id)).toEqual(['mallard', 'wood-duck']);
      expect(parts[0]?.asked.way).toBe('look-alikes');
    }
  });

  it('offers look-alikes and birds of the same group from a large set', () => {
    for (const { taxon, choices, parts } of play(large).flat()) {
      expect(choices).toContain(taxon);
      if (taxon.id === 'mallard') {
        expect(choices).toHaveLength(6);
        expect(choices.map(({ id }) => id)).toContain('wood-duck');
        expect(parts[0]?.asked.way).toBe('look-alikes');
      }
      if (taxon.id === 'redhead') {
        expect(choices).toHaveLength(4);
        expect(parts[0]?.asked.way).toBe('unlike');
      }
    }
  });

  it('lets the player type when there are too many birds to show', () => {
    const wayOf = (suggestNames: boolean) =>
      play(large, { answerBy: 'typed' }, { suggestNames })[0]?.[0]?.parts[0]?.asked.way;
    expect(wayOf(false)).toBe('typed');
    expect(wayOf(true)).toBe('typed-with-suggestions');
  });

  it('asks for as much as the player wants, as far as the photo settles it', () => {
    const subjectsFor = (settings: Partial<ChallengeSettings>, id: string) =>
      play(setOf('all'), settings)
        .flat()
        .find(({ taxon }) => taxon.id === id)
        ?.parts.map(({ asked }) => asked.subject);
    expect(subjectsFor({ naming: 'species' }, 'mallard')).toEqual(['species']);
    expect(subjectsFor({ naming: 'sex' }, 'mallard')).toEqual(['species', 'sex']);
    expect(subjectsFor({ naming: 'everything' }, 'mallard')).toEqual([
      'species',
      'sex',
      'age',
      'eclipse',
    ]);
    // Drakes and hens look alike.
    expect(subjectsFor({ naming: 'everything' }, 'american-coot')).toEqual(['species', 'age']);
  });

  it('marks every part of a question with the time limits', () => {
    const [round] = play(setOf('all'), { naming: 'everything', answerTime: 10, photoTime: 2 });
    expect(round).toHaveLength(10);
    for (const { asked } of round?.flatMap(({ parts }) => parts) ?? []) {
      expect(asked.limits).toEqual({ answerMs: 10_000, photoMs: 2_000 });
    }
  });

  it('draws hard photos more often than easy ones', () => {
    const first = deck.photos.find(({ photo }) => photo.taxon === 'mallard');
    if (!first) throw new Error('The deck is empty');
    const tags = { ...first.photo.tags, pose: 'flying', distance: 'far' } as const;
    const hard = { ...first, photo: { ...first.photo, tags } };
    const photos = deck.photos.map((source) => (source === first ? hard : source));
    const rounds = Array.from({ length: 200 }, (_, seed) =>
      createChallenge({ ...deck, photos }, setOf('woodies'), defaultChallenge, {
        length: 1,
        player: createPlayer(),
        random: seededRandom(seed),
      }),
    ).flat();
    const mallards = rounds.filter(({ taxon }) => taxon.id === 'mallard');
    const hardOnes = mallards.filter(({ card }) => card.photo === hard.photo.id);
    expect(mallards.length).toBeGreaterThan(70);
    expect(hardOnes.length / mallards.length).toBeGreaterThan(0.6);
  });
});
