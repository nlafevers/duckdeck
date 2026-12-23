import { describe, expect, it } from 'vitest';
import taxa from '../../content/taxa/ducks-and-coots.json';
import { matchName, suggestName } from './names';

/** The common names that a typed name fits, and why the app shows a note. */
function match(text: string): string {
  const result = matchName(taxa, text);
  if (result.kind === 'one') {
    return result.note ? `${result.taxon.commonName} (${result.note})` : result.taxon.commonName;
  }
  if (result.kind === 'several') return result.taxa.map((taxon) => taxon.commonName).join(', ');
  return result.kind;
}

describe('matchName', () => {
  it.each([
    ['mallard', 'Mallard'],
    ['BLUE WINGED TEAL', 'Blue-winged Teal'],
    ['Barrows goldeneye', "Barrow's Goldeneye"],
    ['canvas back', 'Canvasback'],
  ])('does not mind capitals, hyphens, or spaces: %s', (text, name) => {
    expect(match(text)).toBe(name);
  });

  it.each([
    ['pintail', 'Northern Pintail'],
    ['wood', 'Wood Duck'],
    ['mallard duck', 'Mallard'],
    ['drake shoveler', 'Northern Shoveler'],
    ['mallards', 'Mallard'],
  ])('takes part of a name, or a few extra words: %s', (text, name) => {
    expect(match(text)).toBe(name);
  });

  it.each([
    ['greenhead', 'Mallard'],
    ['Sprig', 'Northern Pintail'],
    ['spoonie', 'Northern Shoveler'],
    ['mud hen', 'American Coot'],
    ['redleg', 'American Black Duck'],
  ])('knows the names that hunters use: %s', (text, name) => {
    expect(match(text)).toBe(`${name} (other-name)`);
  });

  it.each([
    ['malard', 'Mallard'],
    ['pintial', 'Northern Pintail'],
    ['buffelhead', 'Bufflehead'],
    ['gadwell', 'Gadwall'],
    ['harliquin', 'Harlequin Duck'],
    ['hooded merganzer', 'Hooded Merganser'],
    ['leser scap', 'Lesser Scaup'],
    ['ruddy dcuk', 'Ruddy Duck'],
    ['grenhead', 'Mallard'],
  ])('recognizes a misspelled name, and says so: %s', (text, name) => {
    expect(match(text)).toBe(`${name} (spelling)`);
  });

  it.each([
    ['teal', 'Blue-winged Teal, Cinnamon Teal, Green-winged Teal'],
    ['black mallard', 'American Black Duck, Mottled Duck'],
    ['scaup', 'Greater Scaup, Lesser Scaup'],
    ['bluebill', 'Greater Scaup, Lesser Scaup'],
    ['scotter', 'Black Scoter, Surf Scoter, White-winged Scoter'],
    ['whistler', "Barrow's Goldeneye, Common Goldeneye"],
  ])('lists every bird that a name fits: %s', (text, names) => {
    expect(match(text)).toBe(names);
  });

  it('wants more than a word that fits many birds', () => {
    expect(match('duck')).toBe('vague');
  });

  it.each(['', '  ', 'penguin', 'xyz', 'mal', 'md'])('finds nothing for "%s"', (text) => {
    expect(match(text)).toBe('none');
  });

  it('finds every bird by all of its names', () => {
    for (const taxon of taxa) {
      for (const name of [taxon.commonName, ...taxon.otherNames]) {
        const result = matchName(taxa, name);
        const found = result.kind === 'several' ? result.taxa : [];
        if (result.kind === 'one') expect(result.taxon.id, name).toBe(taxon.id);
        else expect(found, name).toContain(taxon);
      }
    }
  });

  it('never takes a name with one wrong letter for another bird', () => {
    for (const taxon of taxa) {
      const { commonName } = taxon;
      for (let index = 0; index < commonName.length; index++) {
        const changed = `${commonName.slice(0, index)}x${commonName.slice(index + 1)}`;
        const dropped = commonName.slice(0, index) + commonName.slice(index + 1);
        for (const text of [changed, dropped]) {
          const result = matchName(taxa, text);
          expect(result.kind === 'one' && result.taxon.id, text).toBe(taxon.id);
        }
      }
    }
  });
});

describe('suggestName', () => {
  const suggest = (text: string) => suggestName(taxa, text)?.commonName ?? null;

  it('suggests a name only once the letters fit a single bird in the collection', () => {
    expect(suggest('ma')).toBe('Mallard');
    expect(suggest('teal')).toBeNull();
    expect(suggest('cinn')).toBe('Cinnamon Teal');
    expect(suggest('blue')).toBeNull();
    expect(suggest('blue w')).toBe('Blue-winged Teal');
  });

  it('knows the names that hunters use', () => {
    expect(suggest('greenh')).toBe('Mallard');
  });

  it('waits for a second letter, and does not guess', () => {
    expect(suggest('p')).toBeNull();
    expect(suggest('penguin')).toBeNull();
  });
});
