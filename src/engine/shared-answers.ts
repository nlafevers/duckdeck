import type { Subject } from '../content/traits';
import type { Answer, AnsweredPart } from './answer';
import type { Corrections, EngineCard } from './difficulty';
import { createPlayer, isSkillKnown, learnFrom, memoryFor, skillFor } from './player';
import type { StartingLevel } from './player';

/** One player's answers, for working out the difficulty of photos and questions together. */
export interface PlayerAnswers {
  /** A random ID that is the same for all of the player's answers. */
  player: string;
  level?: StartingLevel | undefined;
  answers: readonly Answer[];
}

/** One part of an answer that says something about a photo. */
export interface CountedPart extends AnsweredPart {
  player: string;
  card: EngineCard;
  /** The player's skill for this subject and species group, from all of their answers. */
  skill: number;
  /** What memory added to it when the player answered. */
  memory: number;
}

/**
 * The answers that count toward a photo's difficulty (DESIGN.md §4.5, D-037): from learning mode,
 * to a photo that the player had never seen in any mode, by a player whose skill is known.
 */
export function countAnswers(
  players: readonly PlayerAnswers[],
  cards: ReadonlyMap<string, EngineCard>,
  corrections?: Corrections,
): CountedPart[] {
  return players.flatMap(({ player: id, level, answers }) => {
    const player = createPlayer(level);
    const first: Omit<CountedPart, 'skill'>[] = [];
    for (const answer of [...answers].sort((a, b) => a.answeredAt - b.answeredAt)) {
      const card = cards.get(answer.card);
      if (!card) continue;
      if (answer.mode === 'learning' && !player.photos.has(card.photo)) {
        const memoryOf = (subject: Subject) =>
          memoryFor(player, card, subject, answer.answeredAt).value;
        first.push(
          ...answer.parts.map((part) => ({
            ...part,
            player: id,
            card,
            memory: memoryOf(part.asked.subject),
          })),
        );
      }
      learnFrom(player, card, answer, corrections);
    }
    // Skill is worked out from everything, so a player's earlier first answers count too.
    if (!isSkillKnown(player)) return [];
    return first.map((part) => ({
      ...part,
      skill: skillFor(player, part.card.taxon, part.asked.subject).value,
    }));
  });
}
