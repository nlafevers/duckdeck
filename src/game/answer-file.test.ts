import { describe, expect, it } from 'vitest';
import {
  makeAttempt,
  makeAttemptV2,
  makeAttemptV3,
  makeAttemptV4,
  makeAttemptV5,
  makeAttemptV6,
  makeTaxon,
} from '../content/fixtures';
import { mergeAnswerFiles, nameAnswerFile, readAnswerFile, writeAnswerFile } from './answer-file';
import { createTesterCode } from './tester-code';

const tester = createTesterCode();
const taxa = new Map([['mallard', makeTaxon('mallard')]]);

describe('the answer file', () => {
  it('holds answers in every format, without the device’s ID or the typed text', () => {
    const player = crypto.randomUUID();
    const attempts = [
      makeAttemptV2(),
      makeAttemptV3({ player, typed: 'My name is Pat' }),
      makeAttemptV4({ player, typed: 'My name is Pat' }),
      makeAttemptV5({ player, typed: 'My name is Pat' }),
      makeAttemptV6({ player, typed: 'My name is Pat' }),
      makeAttempt({ player, typed: 'My name is Pat' }),
    ];
    const text = writeAnswerFile(attempts, { tester, startingLevel: 'average' });
    expect(text).not.toContain(player);
    expect(text).not.toContain('Pat');
    const file = readAnswerFile(text);
    expect(file).toMatchObject({ tester, startingLevel: 'average' });
    expect(file.attempts.map(({ id }) => id)).toEqual(attempts.map(({ id }) => id));
  });

  it('is a text file, which phones can share', () => {
    expect(nameAnswerFile(tester)).toBe(`duckdeck-answers-${tester}.txt`);
  });

  it('is refused when it is something else, or has a wrong code', () => {
    const text = writeAnswerFile([], { tester, startingLevel: null });
    expect(() => readAnswerFile('hello')).toThrow();
    expect(() => readAnswerFile('{}')).toThrow();
    expect(() => readAnswerFile(text.replace(tester, 'Pat'))).toThrow('must be a tester code');
  });

  it('is merged with the tester’s other files, but not with those of others', () => {
    const [first, second] = [makeAttempt(), makeAttempt()];
    const write = (code: string, attempts: Parameters<typeof writeAnswerFile>[0]) =>
      readAnswerFile(writeAnswerFile(attempts, { tester: code, startingLevel: null }));
    const other = createTesterCode();
    const merged = mergeAnswerFiles(
      [write(tester, [first]), write(tester, [first, second]), write(other, [makeAttempt()])],
      taxa,
    );
    expect(merged.map(({ player, answers }) => [player, answers.length])).toEqual([
      [tester, 2],
      [other, 1],
    ]);
  });
});
