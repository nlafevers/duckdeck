import { describe, expect, it } from 'vitest';
import { createTesterCode, readTesterCode } from './tester-code';

describe('tester codes', () => {
  it('are easy to read, and different every time', () => {
    const codes = Array.from({ length: 200 }, createTesterCode);
    expect(new Set(codes).size).toBe(200);
    for (const code of codes) {
      expect(code).toMatch(/^[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
      expect(readTesterCode(code)).toBe(code);
    }
  });

  it('can be typed in small letters, with or without the dash', () => {
    const code = createTesterCode();
    expect(readTesterCode(` ${code.toLowerCase().replace('-', ' ')} `)).toBe(code);
    expect(readTesterCode(code.replace('-', ''))).toBe(code);
  });

  it('are refused with one wrong character', () => {
    const code = createTesterCode();
    Array.from(code).forEach((character, index) => {
      if (character === '-') return;
      const other = character === '7' ? '8' : '7';
      expect(readTesterCode(code.slice(0, index) + other + code.slice(index + 1))).toBeNull();
    });
  });

  it.each(['', 'K7QF', 'hello', 'AAAA-AAAA-AAAA', '0000-0000'])('are not %j', (typed) => {
    expect(readTesterCode(typed)).toBeNull();
  });
});
