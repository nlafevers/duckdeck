import { describe, expect, it } from 'vitest';
import { makeAttempt, makeDeck, makePlayableManifest, noDifficulty } from '../content/fixtures';
import type { PackManifest } from '../content/schema';
import { rateDifficulty } from '../engine/difficulty';
import { createChallenge, defaultChallenge, listBirdSets } from '../challenge/challenge';
import { listDeckCards } from './deck';
import { gradeResponse, type Question } from './question';
import { createRound } from '../learning/round';
import { seededRandom } from './random';
import { buildReferenceDeck, measure, type MeasureOptions } from '../progress/stats';

/** A pack that says that naming the birds in all of its photos is two steps harder. */
const plain = makePlayableManifest();
const harder: PackManifest = {
  ...plain,
  difficulty: {
    ...noDifficulty,
    photo: Object.fromEntries(
      plain.photos.map(({ id }) => [`species:${id}`, { value: 2, variance: 0.1 }]),
    ),
  },
};
const options: MeasureOptions = {
  savedAwards: { mastered: [], badges: [], lookAlikeGroups: [] },
  level: 'average',
};
const naming = { subject: 'species', way: 'unlike' } as const;

function pointsFor(question: Question | undefined): number {
  if (!question) throw new Error('The round has questions');
  const { taxon } = question;
  const response = { species: taxon, traits: {}, typed: null, hints: [] };
  return gradeResponse(question, response).parts[0]?.points ?? 0;
}

describe('difficulties that come with a pack', () => {
  it('change how hard the app rates a card', () => {
    const rate = (manifest: PackManifest) => {
      const deck = makeDeck(manifest);
      const [first] = listDeckCards(deck);
      if (!first) throw new Error('The deck has cards');
      return rateDifficulty(first.card, naming, deck.corrections).value;
    };
    expect(rate(harder) - rate(plain)).toBeCloseTo(2);
  });

  it('change what a player’s answers say about their skill', () => {
    const [card] = plain.cards;
    if (!card) throw new Error('The pack has cards');
    const attempts = [makeAttempt({ card: card.id, photo: card.photo })];
    const skill = (manifest: PackManifest) =>
      measure(attempts, [manifest], options).player.skill.overall.value;
    expect(skill(harder)).toBeGreaterThan(skill(plain));
  });

  it('change the points of a challenge', () => {
    const points = (manifest: PackManifest) => {
      const deck = makeDeck(manifest);
      const [all] = listBirdSets(deck, []);
      if (!all) throw new Error('The deck has birds');
      const player = measure([], [manifest], options).player;
      const random = seededRandom(1);
      return pointsFor(
        createChallenge(deck, all, defaultChallenge, { length: 5, player, random })[0],
      );
    };
    expect(points(harder)).toBeGreaterThan(points(plain));
  });

  it('decide what a round asks, and which birds count as known', () => {
    const { questions } = createRound(makeDeck(harder), { random: seededRandom(1) });
    expect(questions.every(({ corrections }) => corrections.photo.size > 0)).toBe(true);
    const difficulty = (manifest: PackManifest) => buildReferenceDeck([manifest])[0]?.difficulty;
    expect(difficulty(harder)).toBeCloseTo((difficulty(plain) ?? 0) + 2);
  });
});
