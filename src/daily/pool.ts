import type { PackManifest } from '../content/schema';
import { luckyGuess } from '../engine/chance';
import { worthOf } from '../engine/points';
import { describeWay, drawSimilar } from '../game/challenge';
import { buildDeck, listDeckCards } from '../game/deck';
import { listFilterOptions, selectAll } from '../game/filters';
import { toTenths } from '../game/question';
import { seededRandom, type Random } from '../game/random';
import { dailyAnswerMs, type PoolQuestion } from './protocol';

/** Harder photos than this say more about luck than about knowing birds. */
const highestWorth = 5;

/** Always the same for a card, so that the site build is repeatable. */
function randomFor(text: string): Random {
  return seededRandom(
    Array.from(text).reduce((sum, letter) => Math.imul(sum, 31) + letter.charCodeAt(0), 7),
  );
}

/**
 * Every question that the daily challenge can ask, the easiest first. The choices are drawn like in
 * ID Challenge Mode, and the points follow the same rule (D-053).
 */
export function buildDailyPool(manifests: readonly PackManifest[]): PoolQuestion[] {
  const deck = buildDeck(manifests, selectAll(listFilterOptions(manifests)));
  const birds = { taxa: deck.taxa.map(({ taxon }) => taxon) };
  const limits = { answerMs: dailyAnswerMs, photoMs: null };
  return listDeckCards(deck)
    .flatMap(({ card, taxon }) => {
      const choices = drawSimilar(taxon, birds, randomFor(card.id));
      const way = describeWay(taxon, choices);
      const part = {
        asked: { subject: 'species', way, limits },
        choiceCount: choices.length,
      } as const;
      const worth = worthOf(card, part, deck.corrections);
      if (worth > highestWorth || (way !== 'look-alikes' && way !== 'same-group')) return [];
      const toWhole = (points: number) => Math.round(toTenths(points) * 10);
      return [
        {
          card: card.id,
          photo: card.photo,
          taxon: taxon.id,
          way,
          choices: choices.map(({ id }) => id),
          right: toWhole(worth),
          unknown: toWhole(worth * luckyGuess(choices.length)),
        },
      ];
    })
    .sort((a, b) => a.right - b.right || (a.card < b.card ? -1 : 1));
}
