import { describe, expect, it } from 'vitest';
import { createRecoveryCode, readRecoveryCode } from './recovery-code';

describe('recovery codes', () => {
  it('are different each time, and read back as they were', () => {
    const codes = Array.from({ length: 200 }, createRecoveryCode);
    expect(new Set(codes).size).toBe(200);
    for (const code of codes) {
      expect(code).toMatch(/^([2-9A-HJ-NP-Z]{4}-){4}[2-9A-HJ-NP-Z]{4}$/);
      expect(readRecoveryCode(code)).toBe(code);
    }
  });

  it('can be typed without dashes, in small letters, and with spaces', () => {
    const code = createRecoveryCode();
    expect(readRecoveryCode(` ${code.toLowerCase().replaceAll('-', ' ')} `)).toBe(code);
    expect(readRecoveryCode(code.replaceAll('-', ''))).toBe(code);
  });

  it('are refused when they are too short or have other characters', () => {
    expect(readRecoveryCode('K7QF-2MXB')).toBeNull();
    expect(readRecoveryCode('K7QF-2MXB-9RTC-LW4H-ZP30')).toBeNull();
    expect(readRecoveryCode('')).toBeNull();
  });
});
