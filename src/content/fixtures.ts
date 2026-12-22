import type { ContentLibrary } from './integrity';
import type { Taxon } from './schema';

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
  };
}
