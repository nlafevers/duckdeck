import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import type { Answer } from './answer';
import type { EngineCard } from './difficulty';
import { askSpecies, day, makeAnswer, makeEngineCard } from './fixtures';
import {
  createPlayer,
  isSkillKnown,
  lowestSkill,
  predict,
  replayAnswers,
  skillFor,
} from './player';

const mallard = makeTaxon('mallard');
const canvasback = makeTaxon('canvasback', { group: 'diver' });
const mallards = [1, 2, 3].map((n) => makeEngineCard(`mallard-${String(n)}`, { taxon: mallard }));
const divers = [1, 2, 3].map((n) => makeEngineCard(`diver-${String(n)}`, { taxon: canvasback }));
const cards = new Map([...mallards, ...divers].map((card) => [card.id, card]));
const [first, second] = mallards as [EngineCard, EngineCard];
const [diver] = divers as [EngineCard];

const replay = (answers: readonly Answer[]) => replayAnswers(answers, cards);
const typed = { asked: askSpecies('typed'), choiceCount: 0 };

describe('replayAnswers', () => {
  it('raises skill after a right answer and lowers it after a miss', () => {
    const start = createPlayer().skill.overall;
    const right = replay([makeAnswer(first)]).skill.overall;
    const wrong = replay([makeAnswer(first, { given: 'teal' })]).skill.overall;
    expect(right.value).toBeGreaterThan(start.value);
    expect(wrong.value).toBeLessThan(start.value);
    expect(right.variance).toBeLessThan(start.variance);
  });

  it('counts "I don\'t know" as a miss', () => {
    const unknown = replay([makeAnswer(first, { given: null })]).skill.overall.value;
    expect(unknown).toBeLessThan(createPlayer().skill.overall.value);
  });

  it('starts from what the player said about themselves', () => {
    const levels = (['beginner', 'average', 'expert'] as const).map((level) =>
      predict(replayAnswers([], cards, { level }), first, typed, 0),
    );
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levels[0]).toBeLessThan(0.5);
    expect(levels[2]).toBeGreaterThan(0.95);
  });

  it('tells skill in one species group from skill in another', () => {
    const answers = Array.from({ length: 30 }, (_, index) =>
      makeAnswer(index % 2 ? (mallards[index % 3] ?? first) : (divers[index % 3] ?? diver), {
        given: index % 2 ? 'mallard' : null,
        answeredAt: index * 30 * day,
      }),
    );
    const player = replay(answers);
    expect(skillFor(player, mallard, 'species').value).toBeGreaterThan(
      skillFor(player, canvasback, 'species').value + 0.25,
    );
  });

  it('remembers the bird for other photos of it, and the photo on top', () => {
    const player = replay([makeAnswer(first)]);
    const now = day / 24;
    const chanceOf = (card: EngineCard) => predict(player, card, typed, now);
    expect(chanceOf(second)).toBeGreaterThan(chanceOf(diver) + 0.1);
    expect(chanceOf(first)).toBeGreaterThan(chanceOf(second));
  });

  it('expects less the longer ago the practice was', () => {
    const player = replay([makeAnswer(first)]);
    const chances = [1, 5, 50].map((days) => predict(player, second, typed, days * day));
    expect(chances).toEqual([...chances].sort((a, b) => b - a));
  });

  it('learns only from learning mode, but remembers photos from challenges', () => {
    const player = replay([makeAnswer(first, { mode: 'challenge', given: 'teal' })]);
    expect(player.skill).toEqual(createPlayer().skill);
    expect(player.birds.size).toBe(0);
    expect(player.answers).toBe(0);
    expect(player.photos.has(first.photo)).toBe(true);
  });

  it('remembers a bird missed in a challenge until learning mode asks about it', () => {
    const missed = makeAnswer(first, { mode: 'challenge', given: 'teal' });
    const later = { answeredAt: day };
    expect(replay([missed]).toReview).toEqual(new Set(['mallard']));
    // Getting it right in another challenge is not a review.
    expect(
      replay([missed, makeAnswer(second, { ...later, mode: 'challenge' })]).toReview.size,
    ).toBe(1);
    expect(replay([missed, makeAnswer(second, later)]).toReview.size).toBe(0);
    expect(replay([makeAnswer(first, { mode: 'challenge' })]).toReview.size).toBe(0);
  });

  it('remembers a bird that was shot by mistake, but not one that was let go', () => {
    const decided = (harvest: 'right' | 'passed-up' | 'bad-shot') =>
      replay([{ ...makeAnswer(first, { mode: 'challenge' }), parts: [], harvest }]);
    expect(decided('bad-shot').toReview).toEqual(new Set(['mallard']));
    expect(decided('passed-up').toReview.size).toBe(0);
    expect(decided('right').toReview.size).toBe(0);
    expect(decided('right').photos.has(first.photo)).toBe(true);
    expect(decided('right').skill).toEqual(createPlayer().skill);
  });

  it('counts a photo shown for comparison as seen, but not as remembered', () => {
    const answer = makeAnswer(diver, { given: 'mallard' });
    const compared = replay([{ ...answer, comparedWith: first.photo }]);
    expect(compared.photos.has(first.photo)).toBe(true);
    expect(predict(compared, first, typed, 0)).toBe(predict(replay([answer]), first, typed, 0));
  });

  it('does not depend on the order in which answers are given to it', () => {
    const answers = mallards.map((card, index) => makeAnswer(card, { answeredAt: index * day }));
    expect(replay([...answers].reverse())).toEqual(replay(answers));
  });

  it('skips answers to cards that no longer exist', () => {
    const gone = makeEngineCard('gone');
    expect(replay([makeAnswer(gone)])).toEqual(createPlayer());
  });

  it('never drops below the lowest skill', () => {
    const misses = Array.from({ length: 300 }, (_, index) =>
      makeAnswer(diver, { given: null, answeredAt: index * 100 * day }),
    );
    expect(replay(misses).skill.overall.value).toBeGreaterThanOrEqual(lowestSkill);
  });

  it('learns about every part of a question', () => {
    const answer = makeAnswer(first);
    const sex = {
      asked: { subject: 'sex', way: 'both' },
      choices: ['drake', 'hen'],
      given: 'hen',
      right: false,
    } as const;
    const player = replay([{ ...answer, parts: [...answer.parts, sex] }]);
    expect(skillFor(player, mallard, 'sex').value).toBeLessThan(
      skillFor(player, mallard, 'species').value,
    );
  });
});

describe('isSkillKnown', () => {
  it('needs 30 answers in learning mode', () => {
    const answers = Array.from({ length: 30 }, (_, index) =>
      makeAnswer(first, { answeredAt: index * day }),
    );
    expect(isSkillKnown(replay(answers))).toBe(true);
    expect(isSkillKnown(replay(answers.slice(1)))).toBe(false);
  });
});
