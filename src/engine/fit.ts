import { guessOf } from './answer';
import {
  difficultyParts,
  firstGuess,
  firstGuessVariance,
  partKeys,
  type Corrections,
  type DifficultyPart,
} from './difficulty';
import { weigh, type Estimate } from './estimate';
import type { CountedPart } from './shared-answers';

/*
 * Works out the difficulty of birds, views, photos, and questions from many players' answers
 * (DESIGN.md §4.5, D-037). Every part is held to its first guess, more loosely the less certain
 * that guess is, so a few surprising answers do not move it far.
 *
 * All parts and all players' skills are adjusted in turns until they agree with the answers. This
 * is a penalized (maximum a posteriori) fit of a Rasch model with guessing.
 */

const maxRounds = 100;
/** The fit is done when no value moves further than this, in steps. */
const settled = 0.002;

/** How far off a player's skill from their own answers may be, as a variance. */
const skillVariance = 1;

/** Values that are fitted together, such as one for each photo. */
interface Block {
  /** Which value each answer uses. */
  indices: Int32Array;
  values: Float64Array;
  information: Float64Array;
  /** How far values may be from zero, as a variance. */
  variance: number;
  /** 1 when a higher value makes a right answer more likely, and -1 when less. */
  sign: 1 | -1;
}

function createBlock(
  keys: readonly string[],
  variance: number,
  sign: Block['sign'],
): Block & { names: string[] } {
  const numbers = new Map<string, number>();
  const indices = Int32Array.from(keys, (key) => {
    const index = numbers.get(key) ?? numbers.size;
    numbers.set(key, index);
    return index;
  });
  return {
    names: [...numbers.keys()],
    indices,
    values: new Float64Array(numbers.size),
    information: new Float64Array(numbers.size),
    variance,
    sign,
  };
}

/** Works out what to add to the first guesses. Parts without any answers are left out. */
export function fitDifficulty(answers: readonly CountedPart[]): Corrections {
  const guesses = answers.map(guessOf);
  /** Everything that does not change during the fit. */
  const known = answers.map(({ card, asked, skill, memory }) => {
    const difficulty = Object.values(firstGuess(card, asked)).reduce((sum, part) => sum + part, 0);
    return skill + memory - difficulty;
  });
  const keys = answers.map(({ card, asked }) => partKeys(card, asked));
  const blockFor = (part: DifficultyPart) =>
    createBlock(
      keys.map((key) => key[part]),
      firstGuessVariance[part],
      -1,
    );
  const parts = {
    bird: blockFor('bird'),
    view: blockFor('view'),
    photo: blockFor('photo'),
    question: blockFor('question'),
  };
  const players = createBlock(
    answers.map(({ player }) => player),
    skillVariance,
    1,
  );
  const blocks: readonly Block[] = [players, ...difficultyParts.map((part) => parts[part])];
  const gaps = Float64Array.from(known);

  for (let round = 0; round < maxRounds; round++) {
    const change = Math.max(0, ...blocks.map((block) => adjust(block, gaps, guesses, answers)));
    if (change < settled) break;
  }

  const read = (part: DifficultyPart, shifts?: ReadonlyMap<string, number>) => {
    const { names, values, information, variance } = parts[part];
    return new Map(
      names.map((name, index): [string, Estimate] => [
        name,
        {
          value: (values[index] ?? 0) - (shifts?.get(subjectOf(name)) ?? 0),
          variance: 1 / ((information[index] ?? 0) + 1 / variance),
        },
      ]),
    );
  };
  return {
    bird: read('bird', averageCorrections(keys, parts)),
    view: read('view'),
    photo: read('photo'),
    question: read('question', referenceCorrections(read('question'))),
  };
}

/** Every key begins with its subject. */
function subjectOf(key: string): string {
  return key.slice(0, key.indexOf(':'));
}

/*
 * Answers cannot tell harder cards from stronger players, or from harder questions. The definition
 * of the scale settles it: zero is the average card, named from unlike choices. So the average card
 * and the easiest way of asking keep their first guesses, separately for every subject.
 */

/** How much harder the average photo became, by subject. */
function averageCorrections(
  keys: readonly Record<DifficultyPart, string>[],
  { bird, view, photo }: Record<DifficultyPart, Block>,
): Map<string, number> {
  const photos = new Map<string, number>();
  keys.forEach((key, answer) => {
    const correction = [bird, view, photo].reduce(
      (sum, { indices, values }) => sum + (values[indices[answer] ?? 0] ?? 0),
      0,
    );
    photos.set(key.photo, correction);
  });
  const bySubject = new Map<string, number[]>();
  for (const [key, correction] of photos) {
    const subject = subjectOf(key);
    bySubject.set(subject, [...(bySubject.get(subject) ?? []), correction]);
  }
  return new Map(
    [...bySubject].map(([subject, values]) => [
      subject,
      values.reduce((sum, value) => sum + value, 0) / values.length,
    ]),
  );
}

/** How much harder the easiest way of asking became, by subject. */
function referenceCorrections(questions: ReadonlyMap<string, Estimate>): Map<string, number> {
  return new Map(
    [...questions]
      .filter(([key]) => key.endsWith(':unlike') || key.endsWith(':both'))
      .map(([key, { value }]) => [subjectOf(key), value]),
  );
}

/** Moves one block toward what the answers say (one Newton step), and returns the largest move. */
function adjust(
  { indices, values, information, variance, sign }: Block,
  gaps: Float64Array,
  guesses: readonly number[],
  answers: readonly CountedPart[],
): number {
  const pushes = new Float64Array(values.length);
  information.fill(0);
  answers.forEach(({ right }, answer) => {
    const index = indices[answer] ?? 0;
    const evidence = weigh(gaps[answer] ?? 0, guesses[answer] ?? 0, right);
    pushes[index] = (pushes[index] ?? 0) + sign * evidence.push;
    information[index] = (information[index] ?? 0) + evidence.information;
  });
  const moves = values.map((value, index) => {
    const pull = (pushes[index] ?? 0) - value / variance;
    // One step at most, so that values with little information do not overshoot.
    return Math.max(-1, Math.min(1, pull / ((information[index] ?? 0) + 1 / variance)));
  });
  moves.forEach((move, index) => {
    values[index] = (values[index] ?? 0) + move;
  });
  indices.forEach((index, answer) => {
    gaps[answer] = (gaps[answer] ?? 0) + sign * (moves[index] ?? 0);
  });
  return moves.reduce((largest, move) => Math.max(largest, Math.abs(move)), 0);
}
