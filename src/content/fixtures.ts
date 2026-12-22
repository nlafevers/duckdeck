import { toCards, toPhotos } from './curation';
import type { ContentLibrary } from './integrity';
import type { CuratedPhoto, PackManifest, SpeciesGroup, Taxon } from './schema';

/** Test data: a small, valid content library that tests can break on purpose. */

export function makeTaxon(id: string, overrides: Partial<Taxon> = {}): Taxon {
  return {
    id,
    commonName: id,
    scientificName: `Anas ${id.replaceAll('-', '')}`,
    rank: 'species',
    parent: null,
    group: 'dabbler',
    bandingCode: null,
    inaturalistTaxonId: null,
    lookAlikes: [],
    fieldMarks: ['A field mark.'],
    ...overrides,
  };
}

export function makeCuratedPhoto(
  number: number,
  overrides: Partial<CuratedPhoto> = {},
): CuratedPhoto {
  const id = String(number);
  return {
    id: `inat-${id}`,
    source: 'inaturalist',
    sourceUrl: `https://www.inaturalist.org/observations/${id}`,
    imageUrl: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/large.jpg`,
    author: 'A. Photographer',
    license: 'CC-BY-4.0',
    attribution: '(c) A. Photographer, some rights reserved (CC BY)',
    labelStatus: 'unverified',
    tags: {
      sex: 'male',
      age: 'adult',
      plumage: 'breeding',
      pose: 'swimming',
      view: 'side',
      light: 'good',
      distance: 'close',
      visibleFieldMarks: ['green head'],
    },
    crops: [{ id: 'full', crop: null }],
    ...overrides,
  };
}

export function makeLibrary(): ContentLibrary {
  return {
    sources: [
      {
        id: 'survey',
        title: 'A survey',
        publisher: 'An agency',
        url: 'https://example.gov/survey',
        accessed: '2026-01-01',
      },
    ],
    taxa: [
      makeTaxon('mallard', { lookAlikes: ['mottled-duck'] }),
      makeTaxon('mottled-duck', { lookAlikes: ['mallard'] }),
    ],
    packs: [
      { id: 'ducks', name: 'Ducks', description: 'Ducks.', taxa: ['mallard', 'mottled-duck'] },
    ],
    regionSets: [
      {
        id: 'test-flyways',
        name: 'Test flyways',
        note: 'For tests.',
        sources: ['survey'],
        regions: [
          { id: 'east', name: 'East', kind: 'flyway', parents: [] },
          { id: 'west', name: 'West', kind: 'flyway', parents: [] },
          {
            id: 'us-xx',
            name: 'Splitland',
            kind: 'state',
            parents: [
              { region: 'east', part: 'East of the divide' },
              { region: 'west', part: 'West of the divide' },
            ],
          },
        ],
      },
    ],
    taxonRegions: [
      { taxon: 'mallard', region: 'east', abundance: 'common', sources: ['survey'], note: 'Note.' },
      {
        taxon: 'mottled-duck',
        region: 'west',
        abundance: 'rare',
        sources: ['survey'],
        note: 'Note.',
      },
    ],
    curations: [
      { taxon: 'mallard', photos: [makeCuratedPhoto(1)] },
      { taxon: 'mottled-duck', photos: [makeCuratedPhoto(2)] },
    ],
  };
}

const playableTaxa: readonly [id: string, commonName: string, group: SpeciesGroup][] = [
  ['mallard', 'Mallard', 'dabbler'],
  ['wood-duck', 'Wood Duck', 'dabbler'],
  ['redhead', 'Redhead', 'diver'],
  ['bufflehead', 'Bufflehead', 'sea-duck'],
  ['ruddy-duck', 'Ruddy Duck', 'stiff-tail'],
  ['american-coot', 'American Coot', 'rail'],
];

/** A pack with enough photos and species groups to play: three photos of each of six species. */
export function makePlayableManifest(): PackManifest {
  const { sources, regionSets } = makeLibrary();
  const curations = playableTaxa.map(([taxon], index) => ({
    taxon,
    photos: [1, 2, 3].map((photo) =>
      makeCuratedPhoto(index * 10 + photo, {
        crops: [
          { id: 'full', crop: null },
          { id: 'tight', crop: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 } },
        ],
      }),
    ),
  }));
  return {
    schemaVersion: 1,
    version: '0.1.0',
    pack: {
      id: 'test-pack',
      name: 'Test pack',
      description: 'For tests.',
      taxa: playableTaxa.map(([id]) => id),
    },
    sources,
    regionSets,
    taxa: playableTaxa.map(([id, commonName, group]) => makeTaxon(id, { commonName, group })),
    taxonRegions: [],
    photos: curations.flatMap(toPhotos),
    cards: curations.flatMap(toCards),
  };
}
