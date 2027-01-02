// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildPackManifest } from '../../src/content/manifest';
import { createPlayer } from '../../src/engine/player';
import { fillTable } from '../../src/bag-limits/bag-limits';
import {
  buildHuntDeck,
  defaultHunt,
  drawTurn,
  findEnd,
  findFlyways,
  listHuntChoices,
  planHunt,
  scoreOf,
  type HuntedCard,
} from '../../src/hunt/hunt';
import { fewestBirds, measureHunts } from '../../src/hunt/hunt-awards';
import { createSavedHunt } from '../../src/hunt/hunt-log';
import { seededRandom } from '../../src/game/random';
import { loadContent } from './load';

const { library } = await loadContent();
const { federal, states } = library.regulations;
const regions = library.regionSets.flatMap((set) => set.regions);
/**
 * The packs, as they are once five players have answered the new photos (D-107). Hunts leave new
 * photos out until then, so this keeps the test the same when the monthly run takes the marks away.
 */
const manifests = library.packs.map(({ id }) => {
  const manifest = buildPackManifest(library, id, '1.0.0');
  return { ...manifest, photos: manifest.photos.map((photo) => ({ ...photo, isNew: undefined })) };
});
const player = createPlayer();

/**
 * Bags that no hunt offers, although the state has a season, because their birds are not regular in
 * the flyway (D-021).
 */
const withoutCards: Partial<Record<string, string[]>> = {
  'us-ks': ['woodcock'],
  'us-nd': ['woodcock'],
  'us-ne': ['woodcock'],
  'us-ok': ['woodcock'],
  'us-tx': ['woodcock'],
  'us-il': ['brant'],
  'us-ms': ['brant'],
  'us-tn': ['brant'],
  'us-wi': ['brant'],
};

describe.each(states)('hunts in $region', (state) => {
  const rules = {
    bags: fillTable(state).bags,
    closed: [...state.noBag, ...(federal?.noBag ?? [])],
  };
  const deck = buildHuntDeck(manifests, findFlyways(regions, state.region), library.taxa);
  const choices = listHuntChoices(deck, rules);
  const plan = (bags: string[]) =>
    planHunt(deck, rules, { ...defaultHunt, bags }, { region: state.region, player });

  it('have enough photos to fill every bag of birds that are regular there', () => {
    const missing = rules.bags.filter(({ id }) => choices.every(({ bag }) => bag.id !== id));
    expect(missing.map(({ id }) => id)).toEqual(withoutCards[state.region] ?? []);
    for (const { bag, limit } of choices) expect(limit, bag.name).toBe(bag.limit);
  });

  it('always have several birds that may not be shot', () => {
    for (const { bag } of choices) {
      const { cards, wanted } = plan([bag.id]);
      const others = new Set(
        cards.map(({ taxon }) => taxon.id).filter((id) => wanted.every((bird) => bird.id !== id)),
      );
      expect(others.size, bag.name).toBeGreaterThanOrEqual(5);
    }
  });

  it('earn a badge for every full bag that is large enough', () => {
    const all = choices.map(({ bag }) => [bag.id]);
    for (const bags of [...all, all.flat()]) {
      const hunt = plan(bags);
      if (hunt.limit < fewestBirds) continue;
      const now = new Date();
      const context = { player: hunt.id, season: state.season, startedAt: now, updatedAt: now };
      const saved = createSavedHunt(hunt, [], 'full-bag', context);
      const full = { ...saved, taken: hunt.limit, legal: hunt.limit };
      const places = { states, closed: federal?.noBag ?? [], regions, birds: library.taxa };
      const { badges } = measureHunts([full], places, []);
      expect(badges[0], bags.join()).toMatchObject({ id: 'hunt/perfect', earned: true });
      expect(badges.filter(({ id, earned }) => earned && id.startsWith('hunt/birds/'))).not.toEqual(
        [],
      );
    }
  });

  it('score clearly below zero for someone who fires at every bird', () => {
    const hunt = plan(['ducks']);
    const random = seededRandom(7);
    const hunts = 40;
    let total = 0;
    let illegal = 0;
    let shown = 0;
    for (let count = 0; count < hunts; count++) {
      const past: HuntedCard[] = [];
      while (findEnd(hunt, past) === null) {
        const turn = drawTurn(hunt, past, { random });
        if (!turn) break;
        past.push({ ...turn, action: 'fire', response: null });
      }
      total += scoreOf(hunt, past);
      illegal += past.filter(({ violation }) => violation !== null).length;
      shown += past.length;
    }
    // About 3 birds in 10 are not legal (D-089), so there are 2 or 3 bad shots in a hunt.
    expect(illegal / shown).toBeGreaterThan(0.2);
    expect(illegal / shown).toBeLessThan(0.4);
    expect(total / hunts).toBeLessThan(-0.8 * hunt.value);
  });
});
