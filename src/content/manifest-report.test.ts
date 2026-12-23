import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeLibrary } from './fixtures';
import { buildPackManifest } from './manifest';
import { formatManifestReport, listCoverage, listGaps } from './manifest-report';
import type { CuratedPhoto } from './schema';

const { tags } = makeCuratedPhoto(1);

/** A pack in which the Mallard has these photos. */
function build(photos: CuratedPhoto[], hasEclipse = true) {
  const library = makeLibrary();
  library.curations[0] = { taxon: 'mallard', photos };
  Object.assign(library.taxa[0] ?? {}, { hasEclipse });
  return buildPackManifest(library, 'ducks', '0.1.0');
}

function gapsOf(...args: Parameters<typeof build>): string[] {
  const own = listCoverage(build(...args)).find(({ taxon }) => taxon.id === 'mallard');
  return own ? listGaps(own) : [];
}

describe('listCoverage', () => {
  it('counts the cards of each photo by how hard they are to name', () => {
    const photos = [
      makeCuratedPhoto(1),
      makeCuratedPhoto(3, { tags: { ...tags, sex: 'female', distance: 'far', light: 'backlit' } }),
    ];
    const [mallard] = listCoverage(build(photos));
    expect(mallard).toMatchObject({ cards: 2, levels: { easy: 1, medium: 0, hard: 1 } });
  });
});

describe('listGaps', () => {
  it('names the levels and kinds of birds that a taxon has nothing of', () => {
    expect(gapsOf([makeCuratedPhoto(1)])).toEqual([
      'medium cards',
      'hard cards',
      'hens',
      'drakes in eclipse',
      'young birds',
      'birds in flight',
    ]);
  });

  it('expects no eclipse plumage where the species has none', () => {
    expect(gapsOf([makeCuratedPhoto(1)], false)).not.toContain('drakes in eclipse');
  });
});

describe('formatManifestReport', () => {
  it('lists the gaps, and where the labels come from', () => {
    const report = formatManifestReport(build([makeCuratedPhoto(1)]));
    expect(report).toMatch(/\| mallard +\| medium cards, hard cards, hens/);
    expect(report).toMatch(/\| agreed +\| 2 +\|/);
  });
});
