import { describe, expect, it } from 'vitest';
import { makeLibrary, makePlayableManifest } from '../content/fixtures';
import type { Taxon } from '../content/schema';
import { createPlayer } from '../engine/player';
import { attemptSchema, createHuntAttempt, toAnswer } from '../game/attempt';
import type { TableBag, TableRule } from '../bag-limits/bag-limits';
import {
  buildHuntDeck,
  defaultHunt,
  drawTurn,
  findEnd,
  findFlyways,
  isPassedUp,
  listHuntChoices,
  planHunt,
  resolveBags,
  scoreOf,
  tally,
  toLimits,
  type Hunt,
  type HuntedCard,
  type HuntSettings,
} from './hunt';
import type { HuntRules } from './hunt-judge';
import { seededRandom } from '../game/random';

const ducks: TableBag = {
  id: 'ducks',
  name: 'Ducks',
  taxa: ['mallard', 'wood-duck', 'redhead'],
  limit: 4,
  rules: [{ label: 'Redheads', taxa: ['redhead'], limit: 1 }],
};
const seaDucks: TableBag = {
  id: 'sea-ducks',
  name: 'Sea ducks',
  taxa: ['bufflehead'],
  limit: 2,
  rules: [],
};
const rules: HuntRules = {
  bags: [ducks, seaDucks],
  closed: [
    { taxa: ['ruddy-duck'], reason: 'Closed.' },
    { taxa: ['american-coot'], reason: 'Closed.' },
  ],
};
const manifest = makePlayableManifest();
const deck = buildHuntDeck([manifest], ['east', 'west'], manifest.taxa);

function plan(settings: Partial<HuntSettings> = {}, from = deck, by = rules): Hunt {
  const options = { region: 'us-xx', player: createPlayer() };
  return planHunt(from, by, { ...defaultHunt, ...settings }, options);
}

type Choose = (isLegal: boolean) => HuntedCard['action'];
const rightly: Choose = (isLegal) => (isLegal ? 'fire' : 'hold');

function play(hunt: Hunt, choose: Choose, seed = 1) {
  const random = seededRandom(seed);
  const past: HuntedCard[] = [];
  let end = findEnd(hunt, past);
  while (end === null) {
    const turn = drawTurn(hunt, past, { random });
    if (!turn) break;
    const { question, violation } = turn;
    const response =
      question.parts.length > 0
        ? { species: question.taxon, traits: {}, typed: null, hints: [] }
        : null;
    const action = choose(violation === null);
    past.push({ ...turn, action, response: action === 'fire' ? response : null });
    end = findEnd(hunt, past);
  }
  return { past, end };
}

describe('planning a hunt', () => {
  it('finds the flyways of a place', () => {
    const regions = makeLibrary().regionSets.flatMap((set) => set.regions);
    expect(findFlyways(regions, 'us-xx')).toEqual(['east', 'west']);
    expect(findFlyways(regions, 'east')).toEqual(['east']);
    expect(findFlyways(regions, 'nowhere')).toEqual([]);
  });

  it('offers the bags that there are enough photos for', () => {
    const large = { ...seaDucks, limit: 9 };
    const geese = { ...seaDucks, id: 'geese', taxa: ['canada-goose'] };
    const offered = listHuntChoices(deck, { ...rules, bags: [ducks, seaDucks, geese] });
    expect(offered.map(({ bag, limit }) => [bag.id, limit])).toEqual([
      ['ducks', 4],
      ['sea-ducks', 2],
    ]);
    // There are three photos of Buffleheads.
    expect(listHuntChoices(deck, { ...rules, bags: [large] })).toEqual([]);
    expect(resolveBags(offered, ['sea-ducks', 'geese'])).toEqual(['sea-ducks']);
    expect(resolveBags(offered, ['geese'])).toEqual(['ducks']);
  });

  it('leaves out legal birds that the player did not come for', () => {
    const met = (hunt: Hunt) => new Set(hunt.cards.map(({ taxon }) => taxon.id));
    expect(met(plan())).toEqual(new Set([...ducks.taxa, 'ruddy-duck', 'american-coot']));
    expect(met(plan({ bags: ['ducks', 'sea-ducks'] })).has('bufflehead')).toBe(true);
    expect(plan({ bags: ['ducks', 'sea-ducks'] }).limit).toBe(6);
  });

  it('shows only look-alikes of the birds when enough of them have no season', () => {
    const others = Array.from({ length: 5 }, (_, index): Taxon => {
      const [mallard] = deck.taxa;
      if (!mallard) throw new Error('The deck is empty');
      return { ...mallard.taxon, id: `closed-${String(index)}`, lookAlikes: ['mallard'] };
    });
    const [example] = deck.photos;
    if (!example) throw new Error('The deck is empty');
    const larger = {
      ...deck,
      taxa: [...deck.taxa, ...others.map((taxon) => ({ taxon, weight: 1 }))],
      photos: [
        ...deck.photos,
        ...others.map(({ id }) => ({
          ...example,
          photo: { ...example.photo, id: `photo-${id}`, taxon: id },
          cards: example.cards.map((card) => ({ ...card, id: `${id}-${card.id}` })),
        })),
      ],
    };
    const closed = [...rules.closed, { taxa: others.map(({ id }) => id), reason: 'Closed.' }];
    const met = plan({}, larger, { ...rules, closed }).cards.map(({ taxon }) => taxon.id);
    expect(met).toContain('closed-0');
    expect(met).not.toContain('american-coot');
  });

  it('leaves out photos that do not show whether a limit for hens counts', () => {
    const unknown = {
      ...deck,
      photos: deck.photos.map((entry) => ({
        ...entry,
        photo: { ...entry.photo, tags: { ...entry.photo.tags, sex: 'mixed' as const } },
      })),
    };
    const hens: TableRule = { label: 'Hens', taxa: ['mallard'], hensOnly: true, limit: 2 };
    const strict = { ...rules, bags: [{ ...ducks, rules: [hens] }] };
    const met = plan({}, unknown, strict).cards.map(({ taxon }) => taxon.id);
    expect(met).not.toContain('mallard');
    expect(met).toContain('wood-duck');
  });
});

describe('a hunt', () => {
  it('ends with a full bag, and pays its full value without a mistake', () => {
    for (let seed = 0; seed < 20; seed++) {
      const hunt = plan();
      const { past, end } = play(hunt, rightly, seed);
      expect(end).toBe('full-bag');
      expect(tally(past, hunt.settings)).toEqual({ legal: 4, taken: 4, misnamed: 0, badShots: 0 });
      expect(scoreOf(hunt, past)).toBe(hunt.value);
      const photos = past.map(({ question }) => question.card.photo);
      expect(new Set(photos).size).toBe(photos.length);
    }
  });

  it('shows birds without a season, and birds whose limit is reached', () => {
    const kinds = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      for (const { violation } of play(plan(), rightly, seed).past) {
        kinds.add(violation?.kind ?? 'legal');
      }
    }
    expect(kinds).toEqual(new Set(['legal', 'closed', 'full']));
  });

  it('ends after the number of birds that the player chose', () => {
    const { past, end } = play(plan({ length: 5 }), () => 'hold');
    expect(past).toHaveLength(5);
    expect(end).toBe('last-bird');
  });

  it('ends when no photos are left', () => {
    const { past, end } = play(plan(), () => null);
    expect(end).toBeNull();
    // Three photos of each of the five species that can come by.
    expect(past).toHaveLength(15);
  });

  it('goes on after a bad shot, unless it is strict', () => {
    const wrongly: Choose = (isLegal) => (isLegal ? 'hold' : 'fire');
    expect(tally(play(plan(), wrongly).past, defaultHunt).badShots).toBeGreaterThan(1);
    const { past, end } = play(plan({ strict: true }), wrongly);
    expect(end).toBe('bad-shot');
    expect(tally(past, defaultHunt).badShots).toBe(1);
  });

  describe('with a wrong name after every shot', () => {
    const lost = { species: null, traits: {}, typed: null, hints: [] };
    const misname = (hunt: Hunt, choose: Choose) => {
      const { past } = play({ ...hunt, settings: { ...hunt.settings, strict: false } }, choose);
      return past.map((hunted) => (hunted.response ? { ...hunted, response: lost } : hunted));
    };

    it('fills the bag for no points', () => {
      const hunt = plan({ naming: 'choices' });
      const past = misname(hunt, rightly);
      expect(findEnd(hunt, past)).toBe('full-bag');
      expect(tally(past, hunt.settings)).toMatchObject({ taken: 4, misnamed: 4, badShots: 0 });
      expect(scoreOf(hunt, past)).toBe(0);
    });

    it('counts each as a bad shot when the player chose so', () => {
      const hunt = plan({ naming: 'choices', strictNaming: true });
      const past = misname(hunt, rightly);
      expect(tally(past, hunt.settings)).toMatchObject({ taken: 4, misnamed: 4, badShots: 4 });
      expect(scoreOf(hunt, past)).toBeCloseTo(-4 * hunt.value);
      expect(findEnd(plan({ ...hunt.settings, strict: true }), past)).toBe('bad-shot');
    });

    it('counts a bird that was not legal only once', () => {
      const hunt = plan({ naming: 'choices', strictNaming: true });
      const past = misname(hunt, () => 'fire').filter(({ violation }) => violation !== null);
      expect(past.length).toBeGreaterThan(0);
      expect(tally(past, hunt.settings).badShots).toBe(past.length);
    });
  });

  it('forgives holding on a bird that hardly anyone could name', () => {
    const hunt = plan();
    const legal = Array.from({ length: 50 }, (_, seed) =>
      drawTurn(hunt, [], { random: seededRandom(seed) }),
    ).find((turn) => turn && !turn.violation);
    if (!legal) throw new Error('No legal bird came by');
    const held = { ...legal, action: 'hold', response: null } as const;
    expect(legal.isUnclear).toBe(false);
    expect(isPassedUp(held)).toBe(true);
    expect(tally([{ ...held, isUnclear: true }], defaultHunt).legal).toBe(0);
    // Taking it still counts.
    expect(tally([{ ...held, isUnclear: true, action: 'fire' }], defaultHunt)).toMatchObject({
      legal: 1,
      taken: 1,
    });
  });

  it('skips photos that did not load', () => {
    const hunt = plan();
    const skipped = deck.photos
      .filter(({ photo }) => photo.taxon !== 'redhead')
      .map(({ photo }) => photo.id);
    expect(drawTurn(hunt, [], { skipped })?.question.taxon.id).toBe('redhead');
  });
});

describe('a bird of a hunt in the answer log', () => {
  const context = {
    player: crypto.randomUUID(),
    round: crypto.randomUUID(),
    responseMs: 1200,
    answeredAt: new Date(),
  };
  const taxa = new Map(manifest.taxa.map((taxon) => [taxon.id, taxon]));

  function save(settings: Partial<HuntSettings>, choose: Choose) {
    const hunt = plan(settings);
    return play(hunt, choose).past.map((hunted) => {
      const attempt = createHuntAttempt(hunted, toLimits(hunt.settings), context);
      expect(attemptSchema.parse(attempt)).toEqual(attempt);
      return { hunted, attempt, answer: toAnswer(attempt, taxa) };
    });
  }

  it('says what the player did, and what was right', () => {
    for (const { hunted, attempt, answer } of save({ photoTime: 2 }, () => 'fire')) {
      const legal = hunted.violation === null;
      expect(attempt).toMatchObject({
        mode: 'hunt-challenge',
        round: context.round,
        photoLimitMs: 2000,
        answerLimitMs: null,
        parts: [{ subject: 'harvest', expected: legal ? 'fire' : 'hold', given: 'fire' }],
      });
      expect(answer).toMatchObject({
        mode: 'challenge',
        parts: [],
        harvest: legal ? 'right' : 'bad-shot',
      });
    }
    for (const { hunted, answer } of save({ decisionTime: 5 }, () => null)) {
      expect(answer.harvest).toBe(hunted.violation === null ? 'passed-up' : 'right');
    }
  });

  it('holds the name that the player gave after a shot', () => {
    const [first] = save({ naming: 'choices' }, () => 'fire');
    expect(first?.hunted.question.choices).toHaveLength(4);
    expect(first?.answer.parts).toMatchObject([{ asked: { way: 'look-alikes' }, right: true }]);
  });
});
