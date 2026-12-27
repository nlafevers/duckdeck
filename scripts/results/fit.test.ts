import { beforeAll, describe, expect, it } from 'vitest';
import { makeCuratedPhoto } from '../../src/content/fixtures';
import type { Curation, DifficultyRecords, PlayerResults } from '../../src/content/schema';
import { toCorrections } from '../../src/engine/corrections';
import { noCorrections, rateDifficulty, type Asked } from '../../src/engine/difficulty';
import {
  makeCommunity,
  photoError,
  shareAnswers,
  type Community,
} from '../../src/engine/scenarios';
import type { PlayerAnswers } from '../../src/engine/shared-answers';
import {
  describeShortage,
  findNewDoubts,
  fitResults,
  formatReport,
  holdBack,
  isWorthwhile,
} from './fit';

const nothing: PlayerResults = {
  players: 0,
  answers: 0,
  difficulty: { bird: {}, view: {}, photo: {}, question: {} },
  lookAlikes: { added: [], removed: [] },
};
const naming: Asked = { subject: 'species', way: 'unlike' };

let community: Community;
let players: PlayerAnswers[];

function fit(some: readonly PlayerAnswers[]) {
  const taxa = community.world.taxa.map(({ taxon }) => taxon);
  return fitResults(some, community.cards, taxa);
}

function resultsOf(some: readonly PlayerAnswers[]): PlayerResults {
  const { results } = fit(some);
  if (!results) throw new Error('Enough players count');
  return results;
}

/** As the app reads it from a pack. */
function readBack({ difficulty }: PlayerResults) {
  return toCorrections([JSON.parse(JSON.stringify(difficulty)) as DifficultyRecords]);
}

beforeAll(() => {
  community = makeCommunity({ seed: 77, players: 60, rounds: 10, mislabeled: 3 });
  players = shareAnswers(community.players);
});

describe('working out the results of all players', () => {
  it('brings the difficulty of photos closer to the true ones, also through the pack', () => {
    const sound = makeCommunity({ seed: 77, players: 40, rounds: 10 });
    const birds = sound.world.taxa.map(({ taxon }) => taxon);
    const { results } = fitResults(shareAnswers(sound.players), sound.cards, birds);
    expect(photoError(sound, readBack(results ?? nothing))).toBeLessThan(
      0.75 * photoError(sound, noCorrections),
    );
  });

  it('makes a card harder that most players miss', () => {
    const { world, cards } = community;
    const [card] = world.cards.filter(({ photo }) => !world.mislabeled.has(photo));
    if (!card) throw new Error('There are cards');
    const missed = players.map((player) => ({
      ...player,
      answers: player.answers.map((answer) =>
        answer.card === card.id
          ? {
              ...answer,
              parts: answer.parts.map((part) => ({ ...part, given: null, right: false })),
            }
          : answer,
      ),
    }));
    const rate = (results: PlayerResults) =>
      rateDifficulty(cards.get(card.id) ?? card, naming, readBack(results)).value;
    expect(rate(resultsOf(missed))).toBeGreaterThan(rate(nothing) + 0.5);
    expect(rate(resultsOf(missed))).toBeGreaterThan(rate(resultsOf(players)));
  });

  it('works out nothing before ten players count', () => {
    const few = fit(players.slice(0, 9));
    expect(few.results).toBeNull();
    expect(few.suspects).toEqual([]);
    expect(describeShortage(few)).toMatch(/^9 of 9 players .* once 10 do\.$/);
    expect(fit(players.slice(0, 10)).results).not.toBeNull();
  });

  it('leaves out every number that fewer than five players stand behind', () => {
    const some = players.slice(0, 12);
    const { photo, bird } = resultsOf(some).difficulty;
    const answered = (match: (id: string) => boolean) =>
      some.filter(({ answers }) => answers.some(({ card }) => match(card))).length;
    expect(Object.keys(photo).length).toBeGreaterThan(5);
    for (const key of Object.keys(photo)) {
      expect(answered((id) => id === key.split(':')[1])).toBeGreaterThanOrEqual(5);
    }
    for (const key of Object.keys(bird)) {
      const [, taxon = ''] = /:(.*)\//.exec(key) ?? [];
      expect(answered((id) => id.startsWith(`${taxon}-photo-`))).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('photos that the stronger players doubt', () => {
  const doubt = {
    photo: 'mallard-1',
    label: 'mallard',
    pickedInstead: 'gadwall',
    picked: 6,
    asked: 7,
  };
  const curate = (overrides = {}): Curation[] => [
    { taxon: 'mallard', photos: [makeCuratedPhoto(1, { id: 'mallard-1', ...overrides })] },
    { taxon: 'gadwall', photos: [makeCuratedPhoto(2, { id: 'gadwall-1' })] },
  ];

  it('are found among all others', () => {
    const { mislabeled } = community.world;
    const { suspects } = fit(players);
    expect(suspects.length).toBeGreaterThan(1);
    for (const { photo, pickedInstead } of suspects) {
      expect(mislabeled.get(photo)?.id).toBe(pickedInstead);
    }
  });

  it('do not make the two birds look alike', () => {
    const { world, cards } = community;
    const [taxon, other] = world.taxa.map(({ taxon }) => taxon);
    const wrongCard = world.cards.find((card) => card.taxon.id === taxon?.id);
    if (!taxon || !other || !wrongCard) throw new Error('There are cards of two birds');
    const birds = world.taxa.map(({ taxon }) => ({ ...taxon, lookAlikes: [] }));
    const mixed = players.map((player) => ({
      ...player,
      answers: player.answers.map((answer) =>
        answer.card === wrongCard.id
          ? {
              ...answer,
              parts: answer.parts.map((part) => ({
                ...part,
                choices: [taxon.id, other.id],
                given: other.id,
                right: false,
              })),
            }
          : answer,
      ),
    }));
    const { results, suspects } = fitResults(mixed, cards, birds);
    expect(suspects.map(({ photo }) => photo)).toContain(wrongCard.photo);
    const pair = [taxon.id, other.id].sort();
    expect(results?.lookAlikes.added).not.toContainEqual(pair);
  });

  it('are held back, with the reason', () => {
    expect(findNewDoubts([doubt], curate())).toEqual([doubt]);
    const changed = holdBack(curate(), [doubt], '2027-02-01');
    expect(changed.map(({ taxon }) => taxon)).toEqual(['mallard']);
    expect(changed[0]?.photos[0]).toMatchObject({
      heldBack: true,
      doubt: { pickedInstead: 'gadwall', picked: 6, asked: 7, agreeing: 3, found: '2027-02-01' },
    });
  });

  it('are not doubted again once somebody has looked at them', () => {
    const settled = {
      pickedInstead: 'gadwall',
      picked: 6,
      asked: 7,
      agreeing: 3,
      found: '2027-01-01',
    };
    expect(findNewDoubts([doubt], curate({ doubt: settled }))).toEqual([]);
    expect(findNewDoubts([doubt], curate({ labelStatus: 'verified' }))).toEqual([]);
    expect(findNewDoubts([doubt], curate({ heldBack: true }))).toEqual([]);
  });
});

it('asks for a new version only when players would notice', () => {
  const results = resultsOf(players);
  expect(isWorthwhile(nothing, results)).toBe(true);
  expect(isWorthwhile(results, results)).toBe(false);
  const [key = ''] = Object.keys(results.difficulty.photo);
  const move = (by: number): PlayerResults => {
    const moved = structuredClone(results);
    const estimate = moved.difficulty.photo[key];
    if (estimate) estimate.value += by;
    return moved;
  };
  expect(isWorthwhile(results, move(0.1))).toBe(false);
  expect(isWorthwhile(results, move(0.3))).toBe(true);
  expect(
    isWorthwhile(results, { ...results, lookAlikes: { added: [['coot', 'teal']], removed: [] } }),
  ).toBe(true);
});

it('reports what changed, without anything about a single player', () => {
  const all = fit(players);
  const { taxa } = community.world;
  const [first] = all.suspects;
  if (!first) throw new Error('There are suspects');
  const report = formatReport(
    all,
    nothing,
    { ...resultsOf(players), lookAlikes: { added: [['bird-1', 'bird-9']], removed: [] } },
    [first],
    new Map([[first.photo, 'https://example.org/1']]),
    taxa.map(({ taxon }) => taxon),
  );
  expect(report).toContain('- Players: 60, of whom 60 have answered enough to count');
  expect(report).toContain(`[${first.photo}](https://example.org/1)`);
  expect(report).toContain('- bird-1 and bird-9 are mixed up, so they are offered together');
  expect(report).toMatch(/\| species +\| typed +\| 1\.7 +\| 2\.\d/);
});
