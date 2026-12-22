import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { partKeys, rateDifficulty, rateQuestion } from './difficulty';
import { fitDifficulty } from './fit';
import { askSpecies, makeEngineCard } from './fixtures';
import type { CountedPart } from './shared-answers';

const mallard = makeTaxon('mallard');
const [easy, hard] = ['easy', 'hard'].map((id) => makeEngineCard(id, { taxon: mallard })) as [
  ReturnType<typeof makeEngineCard>,
  ReturnType<typeof makeEngineCard>,
];
const typed = askSpecies('typed');

/** Average players answer both photos: the easy one always right, the hard one never. */
function answerBoth(players: number): CountedPart[] {
  return Array.from({ length: players }, (_, player) =>
    [easy, hard].map((card) => ({
      player: String(player),
      card,
      asked: typed,
      choices: [],
      given: card === easy ? 'mallard' : 'gadwall',
      right: card === easy,
      skill: 2,
      memory: 0,
    })),
  ).flat();
}

describe('fitDifficulty', () => {
  it('changes nothing without answers', () => {
    const corrections = fitDifficulty([]);
    expect(rateDifficulty(easy, typed, corrections)).toEqual(rateDifficulty(easy, typed));
  });

  it('tells two photos with the same tags apart, more clearly with more answers', () => {
    const difference = (players: number) => {
      const corrections = fitDifficulty(answerBoth(players));
      return (
        rateDifficulty(hard, typed, corrections).value -
        rateDifficulty(easy, typed, corrections).value
      );
    };
    expect(difference(1)).toBeGreaterThan(0.1);
    expect(difference(1)).toBeLessThan(1);
    expect(difference(30)).toBeGreaterThan(2);
  });

  it('becomes more certain with more answers', () => {
    const variance = (players: number) =>
      fitDifficulty(answerBoth(players)).photo.get(partKeys(easy, typed).photo)?.variance;
    expect(variance(30)).toBeLessThan(variance(3) ?? 0);
  });

  it('keeps the average card and the easiest way of asking where they are', () => {
    const answers = answerBoth(10).flatMap((answer): CountedPart[] => [
      answer,
      { ...answer, asked: askSpecies('unlike'), choices: ['mallard', 'coot', 'redhead'] },
    ]);
    const corrections = fitDifficulty(answers);
    const total = (card: typeof easy) =>
      rateDifficulty(card, askSpecies('unlike'), corrections).value -
      rateDifficulty(card, askSpecies('unlike')).value;
    expect(rateQuestion(askSpecies('unlike'), corrections).value).toBe(0);
    expect(total(easy) + total(hard)).toBeCloseTo(0);
  });
});
