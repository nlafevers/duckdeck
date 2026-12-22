import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { makeDeck } from '../content/fixtures';
import { attemptSchema, createAttempt } from '../game/attempt';
import { createRound } from '../game/round';
import { listAttempts, recordAttempt } from './attempt-log';

describe('attempt log', () => {
  it('keeps every answer, oldest first, in the attempt format', async () => {
    const round = crypto.randomUUID();
    const attempts = createRound(makeDeck()).map((question, index) => {
      const answer = question.choices[index % 4] ?? question.taxon;
      return createAttempt(
        { question, answer, traits: {} },
        { round, responseMs: 1234.56, answeredAt: new Date(2026, 0, 1, 12, index) },
      );
    });

    for (const attempt of [...attempts].reverse()) await recordAttempt(attempt);

    const saved = await listAttempts();
    expect(saved).toEqual(attempts);
    for (const attempt of saved) {
      expect(attemptSchema.parse(attempt)).toEqual(attempt);
      expect(attempt).toMatchObject({
        round,
        pack: 'test-pack',
        packVersion: '0.1.0',
        type: 'species',
        difficulty: expect.any(Number) as number,
        responseMs: 1235,
      });
      expect(attempt.correct).toBe(attempt.answer === attempt.taxon);
      expect(attempt.choices).toContain(attempt.answer);
    }
  });

  it('refuses to save the same answer twice', async () => {
    const [attempt] = await listAttempts();
    if (!attempt) throw new Error('The log is empty');
    await expect(recordAttempt(attempt)).rejects.toThrow();
  });
});
