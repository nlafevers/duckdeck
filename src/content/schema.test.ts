import { describe, expect, it } from 'vitest';
import {
  cardSchema,
  packManifestSchema,
  photoSchema,
  stateRegulationsSchema,
  taxonSchema,
} from './schema';
import { makeLibrary, makeStateRegulations, makeTaxon } from './fixtures';

const photo = {
  id: 'mallard-001',
  taxon: 'mallard',
  source: 'inaturalist',
  sourceUrl: 'https://www.inaturalist.org/observations/1',
  imageUrl: 'https://example.org/1.jpg',
  bytes: 200_000,
  author: 'A. Photographer',
  license: 'CC-BY-4.0',
  attribution: 'A. Photographer, CC BY 4.0',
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
};

const card = {
  id: 'mallard-001-full',
  photo: 'mallard-001',
  crop: null,
};

describe('taxonSchema', () => {
  it('accepts a complete taxon', () => {
    expect(taxonSchema.safeParse(makeTaxon('mallard')).success).toBe(true);
  });

  it.each(['Mallard', 'northern_pintail', 'wood duck', '-coot', ''])(
    'rejects %j as an ID',
    (id) => {
      expect(taxonSchema.safeParse({ ...makeTaxon('mallard'), id }).success).toBe(false);
    },
  );

  it('rejects unknown fields, so typos are caught', () => {
    expect(taxonSchema.safeParse({ ...makeTaxon('mallard'), lookalikes: [] }).success).toBe(false);
  });
});

describe('photoSchema', () => {
  it('accepts an attributed CC BY photo', () => {
    expect(photoSchema.safeParse(photo).success).toBe(true);
  });

  it.each(['CC-BY-SA-4.0', 'CC-BY-NC-4.0', 'CC-BY-ND-4.0', 'all-rights-reserved', ''])(
    'rejects the license %j',
    (license) => {
      expect(photoSchema.safeParse({ ...photo, license }).success).toBe(false);
    },
  );

  it.each(['sourceUrl', 'author', 'license', 'attribution'])('requires %s', (field) => {
    expect(photoSchema.safeParse({ ...photo, [field]: undefined }).success).toBe(false);
  });
});

describe('cardSchema', () => {
  it('accepts a crop inside the photo and rejects one outside it', () => {
    const inside = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
    expect(cardSchema.safeParse({ ...card, crop: inside }).success).toBe(true);
    expect(cardSchema.safeParse({ ...card, crop: { ...inside, x: 0.75 } }).success).toBe(false);
  });
});

describe('stateRegulationsSchema', () => {
  const state = makeStateRegulations();
  const bag = state.bags[0];

  it('accepts limits with their sources', () => {
    expect(stateRegulationsSchema.safeParse(state).success).toBe(true);
  });

  it.each([undefined, []])(
    'rejects a bag, a limit, or a closed bird with sources %j',
    (sources) => {
      const closed = { taxa: ['mottled-duck'], status: 'closed', reason: 'No season.' };
      const broken = [
        { ...state, bags: [{ ...bag, sources }] },
        { ...state, bags: [{ ...bag, rules: [{ ...bag?.rules[0], sources }] }] },
        { ...state, noBag: [{ ...closed, sources }] },
      ];
      for (const entry of broken)
        expect(stateRegulationsSchema.safeParse(entry).success).toBe(false);
    },
  );

  it('rejects a source without a link', () => {
    const sources = state.sources.map((source) => ({ ...source, url: undefined }));
    expect(stateRegulationsSchema.safeParse({ ...state, sources }).success).toBe(false);
  });
});

describe('packManifestSchema', () => {
  it('accepts a manifest with photos and cards', () => {
    const { packs, sources, taxa, regionSets, taxonRegions } = makeLibrary();
    const manifest = {
      schemaVersion: 7,
      version: '0.1.0',
      pack: packs[0],
      sources,
      taxa,
      regionSets,
      taxonRegions,
      photos: [photo],
      cards: [card],
      difficulty: { bird: {}, view: {}, photo: {}, question: {} },
    };
    expect(packManifestSchema.safeParse(manifest).success).toBe(true);
    expect(packManifestSchema.safeParse({ ...manifest, version: 'latest' }).success).toBe(false);
  });
});
