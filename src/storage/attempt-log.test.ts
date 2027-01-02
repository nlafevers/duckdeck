import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { attemptSchema, createAttempt } from '../game/attempt';
import { gradeResponse } from '../game/question';
import { createRound } from '../learning/round';
import { listAttempts, recordAttempt } from './attempt-log';

describe('attempt log', () => {
  it('keeps every answer, oldest first, in the attempt format', async () => {
    const player = crypto.randomUUID();
    const round = crypto.randomUUID();
    const attempts = createRound(makeDeck()).questions.map((question, index) => {
      const species = question.choices[index % 3] ?? null;
      const answered = gradeResponse(question, {
        species,
        traits: { sex: 'hen' },
        typed: species ? null : 'malard',
        hints: [],
      });
      return createAttempt(answered, {
        mode: 'learning',
        birdSet: null,
        player,
        round,
        responseMs: 1234.56,
        answeredAt: new Date(2026, 0, 1, 12, index),
      });
    });

    for (const attempt of [...attempts].reverse()) await recordAttempt(attempt);

    const saved = await listAttempts();
    expect(saved).toEqual(attempts);
    for (const attempt of saved) {
      expect(attemptSchema.parse(attempt)).toEqual(attempt);
      expect(attempt).toMatchObject({
        mode: 'learning',
        birdSet: null,
        player,
        round,
        pack: 'test-pack',
        packVersion: '0.1.0',
        appVersion: expect.stringMatching(/^\d+\.\d+\.\d+/) as string,
        engineVersion: expect.any(Number) as number,
        responseMs: 1235,
      });
    }
  });

  it('refuses to save the same answer twice', async () => {
    const [attempt] = await listAttempts();
    if (!attempt) throw new Error('The log is empty');
    await expect(recordAttempt(attempt)).rejects.toThrow();
  });
});
