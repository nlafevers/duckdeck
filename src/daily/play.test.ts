import { describe, expect, it } from 'vitest';
import { makeAttempt, makeDeck, makePlayableManifest } from '../content/fixtures';
import { gradeResponse, sumPoints } from '../game/question';
import { seededRandom } from '../game/random';
import { measureDaily, toDailyAnswers, toQuestions } from './play';
import { pickDailyQuestions, scoreDaily } from './pick';
import { buildDailyPool } from './pool';
import type { DailyRound } from './protocol';

const manifest = makePlayableManifest();
const deck = makeDeck(manifest);
const picked = pickDailyQuestions(buildDailyPool([manifest]), new Set(), seededRandom(1));
const round: DailyRound = {
  date: '2026-12-27',
  id: '11111111-1111-4111-8111-111111111111',
  questions: picked.map(({ card, way, choices }) => ({ card, way, choices })),
};

function answer(index: number, given: string | null) {
  const question = picked[index];
  if (!question) throw new Error('No such question');
  return makeAttempt({
    card: question.card,
    taxon: question.taxon,
    given,
    round: round.id,
  });
}

describe('playing the daily challenge', () => {
  it('asks the questions of the round, worth the points that the service counts', () => {
    const questions = toQuestions(round, deck, deck.corrections) ?? [];
    expect(questions.map(({ card }) => card.id)).toEqual(picked.map(({ card }) => card));
    questions.forEach((question, index) => {
      const names = question.choices.map(({ id }) => id);
      expect([...names].sort()).toEqual([...(picked[index]?.choices ?? [])].sort());
      const pays = (species: typeof question.taxon | null) => {
        const response = { species, traits: {}, typed: null, hints: [] };
        return Math.round(sumPoints(gradeResponse(question, response).parts) * 10);
      };
      expect(pays(question.taxon)).toBe(picked[index]?.right);
      expect(pays(null)).toBe(picked[index]?.unknown);
    });
  });

  it('cannot be played without all of the photos', () => {
    expect(toQuestions(round, makeDeck({ ...manifest, photos: [] }), deck.corrections)).toBeNull();
  });

  it('counts the first answer to each question, from this round only', () => {
    const [first, second] = picked;
    if (!first || !second) throw new Error('There are questions');
    const attempts = [
      { ...answer(2, null), round: 'another-round' },
      answer(0, 'another-bird'),
      answer(0, first.taxon),
      answer(1, second.taxon),
    ];
    const progress = measureDaily(round, attempts);
    expect(progress).toMatchObject({ answered: 2, isDone: false, right: 1 });
    expect(toDailyAnswers(round, progress).answers.slice(0, 3)).toEqual([
      'another-bird',
      second.taxon,
      null,
    ]);
  });

  it('is done after ten answers', () => {
    const attempts = picked.map(({ taxon }, index) => answer(index, taxon));
    const progress = measureDaily(round, attempts);
    expect(progress).toMatchObject({ answered: 10, isDone: true, right: 10 });
    const { answers } = toDailyAnswers(round, progress);
    expect(scoreDaily(picked, answers)).toBe(picked.reduce((sum, { right }) => sum + right, 0));
  });
});
