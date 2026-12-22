import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { findNames } from './names';

const names = ['Mallard', 'Green-winged Teal', 'Blue-winged Teal', "Steller's Eider"].map(
  (commonName, index) => makeTaxon(`taxon-${String(index)}`, { commonName }),
);

function find(text: string): string[] {
  return findNames(names, text).map(({ commonName }) => commonName);
}

describe('findNames', () => {
  it.each([
    ['mal', ['Mallard']],
    ['TEAL', ['Blue-winged Teal', 'Green-winged Teal']],
    ['green wing', ['Green-winged Teal']],
    ['teal gre', ['Green-winged Teal']],
    ['stellers', ["Steller's Eider"]],
    ['steller’s e', ["Steller's Eider"]],
    ['lard', []],
    ['m', []],
    ['  ', []],
  ])('finds the right species for "%s"', (text, expected) => {
    expect(find(text)).toEqual(expected);
  });
});
