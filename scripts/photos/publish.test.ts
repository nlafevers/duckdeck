import { describe, expect, it } from 'vitest';
import { findProblem, findUnpublished } from './publish';

const copy = {
  file: 'inat-1-0123abcd.webp',
  bytes: 3,
  sha256: '0'.repeat(64),
  original: 'https://example.org/1.jpg',
};

describe('findUnpublished', () => {
  it('finds copies that are missing or cut short', () => {
    const files = { a: copy, b: { ...copy, file: 'b.webp' }, c: { ...copy, file: 'c.webp' } };
    const stored = new Map([
      [copy.file, 3],
      ['b.webp', 2],
    ]);
    expect(findUnpublished(files, stored)).toEqual(['b', 'c']);
  });
});

describe('findProblem', () => {
  const app = 'https://nlafevers.github.io';
  const respond = (headers: Record<string, string>, status = 200) => ({
    status,
    headers: new Headers(headers),
  });

  it('accepts a whole photo that the app may save', () => {
    const headers = { 'content-length': '3', 'access-control-allow-origin': app };
    expect(findProblem(copy, respond(headers), app)).toBeNull();
    expect(findProblem(copy, respond({ 'access-control-allow-origin': '*' }), app)).toBeNull();
  });

  it('says what is wrong otherwise', () => {
    expect(findProblem(copy, respond({}, 404), app)).toBe('HTTP 404');
    expect(findProblem(copy, respond({ 'content-length': '2' }), app)).toContain('2 bytes');
    expect(findProblem(copy, respond({ 'content-length': '3' }), app)).toContain('CORS');
  });
});
