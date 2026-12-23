import { z } from 'zod';
import { appVersion } from '../app-version';
import type { Taxon } from '../content/schema';
import type { StartingLevel } from '../engine/player';
import type { PlayerAnswers } from '../engine/shared-answers';
import { sharedAttemptSchema, toAnswer, type Attempt, type SharedAttempt } from './attempt';
import { readTesterCode } from './tester-code';

/*
 * The file that beta testers send in (D-064). It holds what the engine needs to work out how hard
 * photos and questions are, and nothing about the person. The app only makes the file; the tester
 * decides whether to send it.
 */

const answerFileSchema = z.strictObject({
  format: z.literal('duckdeck-answers'),
  formatVersion: z.literal(1),
  /** The tester's code, which stands for the player. */
  tester: z.string().refine((code) => readTesterCode(code) === code, 'must be a tester code'),
  /** The answer to "How well do you know ducks?". */
  startingLevel: z.enum(['beginner', 'average', 'expert']).nullable(),
  appVersion: z.string(),
  attempts: z.array(sharedAttemptSchema),
});
export type AnswerFile = z.infer<typeof answerFileSchema>;

interface AnswerFileOptions {
  tester: string;
  startingLevel: StartingLevel | null;
}

/** The text of the file with a tester's answers. */
export function writeAnswerFile(
  attempts: readonly Attempt[],
  { tester, startingLevel }: AnswerFileOptions,
): string {
  const file: AnswerFile = {
    format: 'duckdeck-answers',
    formatVersion: 1,
    tester,
    startingLevel,
    appVersion,
    attempts: attempts.map((attempt) => sharedAttemptSchema.parse(attempt)),
  };
  return JSON.stringify(file);
}

/** Phones refuse to share JSON files, but not text files. */
export function nameAnswerFile(tester: string): string {
  return `duckdeck-answers-${tester}.txt`;
}

/** Reads a file that a tester sent. Throws when it is not one, or is damaged. */
export function readAnswerFile(text: string): AnswerFile {
  return answerFileSchema.parse(JSON.parse(text));
}

/**
 * Everything that each tester answered. Testers send all of their answers every time, and may start
 * over in between, so answers that are in several files count once.
 */
export function mergeAnswerFiles(
  files: readonly AnswerFile[],
  taxa: ReadonlyMap<string, Pick<Taxon, 'id' | 'group' | 'lookAlikes'>>,
): PlayerAnswers[] {
  const testers = [...new Set(files.map(({ tester }) => tester))];
  return testers.map((tester) => {
    const own = files.filter((file) => file.tester === tester);
    const attempts = new Map<string, SharedAttempt>(
      own.flatMap((file) => file.attempts.map((attempt) => [attempt.id, attempt] as const)),
    );
    return {
      player: tester,
      level: own.find(({ startingLevel }) => startingLevel !== null)?.startingLevel ?? undefined,
      answers: [...attempts.values()].map((attempt) => toAnswer(attempt, taxa)),
    };
  });
}
