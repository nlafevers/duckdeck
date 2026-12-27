import { describe, expect, it } from 'vitest';
import {
  makeAttempt,
  makeAttemptV2,
  makeAttemptV3,
  makeAttemptV4,
  makeAttemptV5,
  makeAttemptV6,
} from '../content/fixtures';
import { toDevice, toShared } from './records';

describe('records of an account', () => {
  it('hold answers in every format, without the device’s ID or the typed text', () => {
    const player = crypto.randomUUID();
    const personal = { player, typed: 'My name is Pat' };
    const answers = [
      makeAttemptV2(),
      makeAttemptV3(personal),
      makeAttemptV4(personal),
      makeAttemptV5(personal),
      makeAttemptV6(personal),
      makeAttempt(personal),
    ];
    const shared = toShared({ answers, hunts: [], surveys: [] });
    expect(JSON.stringify(shared)).not.toContain(player);
    expect(JSON.stringify(shared)).not.toContain('Pat');

    const other = crypto.randomUUID();
    const received = toDevice(shared, other).answers;
    expect(received.map(({ id }) => id)).toEqual(answers.map(({ id }) => id));
    expect(received.at(-1)).toMatchObject({ player: other, typed: null });
  });
});
