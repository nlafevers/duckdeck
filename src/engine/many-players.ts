import { difficultyParts, partKeys, type Corrections } from './difficulty';
import type { CountedPart } from './shared-answers';

/*
 * What is worked out from players' answers becomes public with the game. It has to come from many
 * players, so that nobody can read a single player's answers from it (D-099).
 */

/** Before this many players count, nothing is worked out. */
export const fewestPlayers = 10;
/** This many different players have to stand behind every single number. */
export const fewestPlayersForPart = 5;

export function countPlayers(answers: readonly CountedPart[]): number {
  return new Set(answers.map(({ player }) => player)).size;
}

/** Leaves out the parts of difficulty that only a few players have answered. */
export function leaveOutRarelyAnswered(
  corrections: Corrections,
  answers: readonly CountedPart[],
): Corrections {
  const playersOf = new Map<string, Set<string>>();
  for (const { card, asked, player } of answers) {
    const keys = partKeys(card, asked);
    for (const part of difficultyParts) {
      const name = `${part} ${keys[part]}`;
      playersOf.set(name, (playersOf.get(name) ?? new Set()).add(player));
    }
  }
  const keep = (part: (typeof difficultyParts)[number]) =>
    new Map(
      [...corrections[part]].filter(
        ([key]) => (playersOf.get(`${part} ${key}`)?.size ?? 0) >= fewestPlayersForPart,
      ),
    );
  return {
    bird: keep('bird'),
    view: keep('view'),
    photo: keep('photo'),
    question: keep('question'),
  };
}
