import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeLibrary, makeTaxon } from './fixtures';
import { buildPackManifest, findManifestProblems } from './manifest';
import type { LookAlikeChanges, PackManifest, Photo } from './schema';

function build(change: (library: ReturnType<typeof makeLibrary>) => void = () => undefined) {
  const library = makeLibrary();
  change(library);
  return buildPackManifest(library, 'ducks', '0.1.0');
}

function withPhoto(manifest: PackManifest, change: Partial<Photo>): PackManifest {
  return {
    ...manifest,
    photos: manifest.photos.map((photo, index) => (index === 0 ? { ...photo, ...change } : photo)),
  };
}

describe('buildPackManifest', () => {
  it('turns curated photos into photos and cards', () => {
    const manifest = build((library) => {
      library.curations = [
        {
          taxon: 'mallard',
          photos: [
            makeCuratedPhoto(1, {
              crops: [
                { id: 'full', crop: null },
                { id: 'head', crop: { x: 0.2, y: 0.1, width: 0.3, height: 0.3 } },
              ],
            }),
          ],
        },
        { taxon: 'mottled-duck', photos: [makeCuratedPhoto(2)] },
      ];
    });
    expect(manifest.photos.map(({ id, taxon }) => [id, taxon])).toEqual([
      ['inat-1', 'mallard'],
      ['inat-2', 'mottled-duck'],
    ]);
    expect(manifest.cards.map(({ id }) => id)).toEqual([
      'inat-1-full',
      'inat-1-head',
      'inat-2-full',
    ]);
    expect(findManifestProblems(manifest)).toEqual([]);
  });

  it('says nothing about a doubt when a photo is back', () => {
    const doubt = {
      pickedInstead: 'mottled-duck',
      picked: 6,
      asked: 7,
      agreeing: 3,
      found: '2027-02-01',
    };
    const manifest = build((library) => {
      library.curations[0]?.photos.push(makeCuratedPhoto(3, { doubt }));
    });
    expect(manifest.photos.map(({ id }) => id)).toContain('inat-3');
    expect(JSON.stringify(manifest)).not.toContain('doubt');
    expect(findManifestProblems(manifest)).toEqual([]);
  });

  it('offers the look-alikes that players mix up, and not those that they tell apart', () => {
    const lookAlikesAfter = (changes: LookAlikeChanges) =>
      build((library) => {
        library.lookAlikeChanges = changes;
      }).taxa.map(({ lookAlikes }) => lookAlikes);
    const pair: [string, string] = ['mallard', 'mottled-duck'];
    expect(lookAlikesAfter({ added: [], removed: [] })).toEqual([['mottled-duck'], ['mallard']]);
    expect(lookAlikesAfter({ added: [], removed: [pair] })).toEqual([[], []]);
    const unlisted = build((library) => {
      for (const taxon of library.taxa) taxon.lookAlikes = [];
      library.lookAlikeChanges = { added: [pair], removed: [] };
    });
    expect(unlisted.taxa.map(({ lookAlikes }) => lookAlikes)).toEqual([
      ['mottled-duck'],
      ['mallard'],
    ]);
  });

  it('leaves out taxa, photos, and look-alikes from outside the pack', () => {
    const manifest = build((library) => {
      library.taxa.push(makeTaxon('gadwall', { lookAlikes: ['mallard'] }));
      library.taxa[0]?.lookAlikes.push('gadwall');
      library.curations.push({ taxon: 'gadwall', photos: [makeCuratedPhoto(3)] });
    });
    expect(manifest.taxa.map(({ id }) => id)).toEqual(['mallard', 'mottled-duck']);
    expect(manifest.taxa[0]?.lookAlikes).toEqual(['mottled-duck']);
    expect(manifest.photos).toHaveLength(2);
  });

  it('leaves out photos that are held back, with their cards', () => {
    const manifest = build((library) => {
      library.curations[0]?.photos.push(makeCuratedPhoto(3, { heldBack: true }));
    });
    expect(manifest.photos.map(({ id }) => id)).toEqual(['inat-1', 'inat-2']);
    expect(manifest.cards.map(({ photo }) => photo)).toEqual(['inat-1', 'inat-2']);
  });

  it('brings the worked-out difficulties of its own birds and photos, and of all questions', () => {
    const estimate = { value: 1, variance: 0.1 };
    const manifest = build((library) => {
      library.difficulty = {
        bird: { 'species:mallard/hen': estimate, 'species:gadwall/hen': estimate },
        view: { 'species:flying/side/good/far': estimate },
        photo: { 'species:inat-1': estimate, 'sex:inat-1': estimate, 'species:inat-9': estimate },
        question: { 'species:typed': estimate },
      };
    });
    expect(manifest.difficulty).toEqual({
      bird: { 'species:mallard/hen': estimate },
      view: { 'species:flying/side/good/far': estimate },
      photo: { 'species:inat-1': estimate, 'sex:inat-1': estimate },
      question: { 'species:typed': estimate },
    });
  });

  it('refuses a pack with a taxon that has no photos', () => {
    expect(() =>
      build((library) => {
        library.curations.pop();
      }),
    ).toThrow('taxon mottled-duck has no photos');
  });

  it('refuses a photo whose species nobody stands behind', () => {
    expect(() =>
      build((library) => {
        Object.assign(library.curations[0]?.photos[0] ?? {}, { labelStatus: 'unverified' });
      }),
    ).toThrow('Photo inat-1: is unverified, so it cannot be in a pack');
  });

  it('refuses an unknown pack', () => {
    expect(() => buildPackManifest(makeLibrary(), 'geese', '0.1.0')).toThrow(
      'Pack geese does not exist',
    );
  });

  it.each(['CC-BY-SA-4.0', 'CC-BY-NC-4.0', 'all-rights-reserved'])(
    'refuses a photo licensed %s',
    (license) => {
      expect(() =>
        build((library) => {
          Object.assign(library.curations[0]?.photos[0] ?? {}, { license });
        }),
      ).toThrow('photos.0.license');
    },
  );
});

describe('findManifestProblems', () => {
  it('reports an image outside the openly licensed iNaturalist images', () => {
    const imageUrl = 'https://static.inaturalist.org/photos/1/large.jpg';
    expect(findManifestProblems(withPhoto(build(), { imageUrl }))).toEqual([
      'Photo inat-1: image URL is not an openly licensed image on inaturalist',
    ]);
  });

  it('reports a license that iNaturalist does not offer', () => {
    expect(findManifestProblems(withPhoto(build(), { license: 'CC-BY-2.0' }))).toEqual([
      'Photo inat-1: inaturalist does not offer the license CC-BY-2.0',
    ]);
  });

  it('accepts only public domain photos from the U.S. Fish and Wildlife Service', () => {
    const photo = {
      source: 'usfws',
      sourceUrl: 'https://www.fws.gov/media/canvasback-hen',
      imageUrl: 'https://www.fws.gov/sites/default/files/images/2005-05/111.jpg',
      license: 'public-domain',
    } as const;
    expect(findManifestProblems(withPhoto(build(), photo))).toEqual([]);
    expect(findManifestProblems(withPhoto(build(), { ...photo, license: 'CC-BY-4.0' }))).toEqual([
      'Photo inat-1: usfws does not offer the license CC-BY-4.0',
    ]);
    const imageUrl = 'https://example.org/sites/default/files/111.jpg';
    expect(findManifestProblems(withPhoto(build(), { ...photo, imageUrl }))).toEqual([
      'Photo inat-1: image URL is not an openly licensed image on usfws',
    ]);
  });

  it('accepts photos from Wikimedia Commons only with the page that they are on', () => {
    const photo = {
      source: 'wikimedia-commons',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Eider_(1).jpg',
      imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Eider_%281%29.jpg',
      license: 'CC-BY-2.0',
    } as const;
    expect(findManifestProblems(withPhoto(build(), photo))).toEqual([]);
    const smaller =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Eider_%281%29.jpg/1280px-Eider_%281%29.jpg';
    expect(findManifestProblems(withPhoto(build(), { ...photo, imageUrl: smaller }))).toEqual([]);
    const sourceUrl = 'https://commons.wikimedia.org/wiki/File:Eider_(2).jpg';
    expect(findManifestProblems(withPhoto(build(), { ...photo, sourceUrl }))).toEqual([
      'Photo inat-1: the image is not the one that its page shows',
    ]);
    // Wikipedia itself also has images under fair use, which others may not use.
    const imageUrl = 'https://upload.wikimedia.org/wikipedia/en/a/ab/Eider_%281%29.jpg';
    expect(findManifestProblems(withPhoto(build(), { ...photo, imageUrl }))).toEqual([
      'Photo inat-1: image URL is not an openly licensed image on wikimedia-commons',
    ]);
  });

  it('accepts only public domain photos from the U.S. Geological Survey', () => {
    const photo = {
      source: 'us-government',
      sourceUrl: 'https://www.usgs.gov/media/images/barrows-goldeneye-water',
      imageUrl:
        'https://d9-wret.s3.us-west-2.amazonaws.com/assets/palladium/production/s3fs-public/thumbnails/image/BAGO%201.jpg',
      license: 'public-domain',
    } as const;
    expect(findManifestProblems(withPhoto(build(), photo))).toEqual([]);
    expect(findManifestProblems(withPhoto(build(), { ...photo, license: 'CC-BY-2.0' }))).toEqual([
      'Photo inat-1: us-government does not offer the license CC-BY-2.0',
    ]);
    const sourceUrl = 'https://www.example.gov/media/images/barrows-goldeneye-water';
    expect(findManifestProblems(withPhoto(build(), { ...photo, sourceUrl }))).toEqual([
      'Photo inat-1: source URL is not a page on us-government',
    ]);
  });

  it('accepts photos from Artsobservasjoner only under CC BY 4.0 and with their own page', () => {
    const imageUrl =
      'https://api.gbif.org/v1/image/cache/occurrence/12/media/5b48989425c541c6e2436d8cb11f110d';
    const photo = {
      source: 'artsobservasjoner',
      sourceUrl: 'https://www.gbif.org/occurrence/12',
      imageUrl,
      license: 'CC-BY-4.0',
    } as const;
    expect(findManifestProblems(withPhoto(build(), photo))).toEqual([]);
    for (const license of ['CC0-1.0', 'CC-BY-3.0', 'public-domain'] as const) {
      expect(findManifestProblems(withPhoto(build(), { ...photo, license }))).toEqual([
        `Photo inat-1: artsobservasjoner does not offer the license ${license}`,
      ]);
    }
    const sourceUrl = 'https://www.gbif.org/occurrence/123';
    expect(findManifestProblems(withPhoto(build(), { ...photo, sourceUrl }))).toEqual([
      'Photo inat-1: the image is not from the observation on its page',
    ]);
  });

  it('reports a card whose photo is missing', () => {
    const manifest = build();
    manifest.cards.push({
      id: 'lost',
      photo: 'inat-99',
      crop: null,
    });
    expect(findManifestProblems(manifest)).toEqual(['Card lost: photo inat-99 does not exist']);
  });
});
