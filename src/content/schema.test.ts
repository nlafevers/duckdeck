import { describe, expect, it } from 'vitest';
import {
  cardSchema,
  packManifestSchema,
  photoSchema,
  regulationStatusSchema,
  taxonSchema,
} from './schema';
import { makeLibrary, makeTaxon } from './fixtures';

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

describe('regulationStatusSchema', () => {
  it('requires a link to the official source', () => {
    const status = { taxon: 'mallard', region: 'us-me', season: '2026-27', status: 'huntable' };
    expect(regulationStatusSchema.safeParse(status).success).toBe(false);
    expect(
      regulationStatusSchema.safeParse({ ...status, sourceUrl: 'https://example.gov/rules' })
        .success,
    ).toBe(true);
  });
});

describe('packManifestSchema', () => {
  it('accepts a manifest with photos and cards', () => {
    const { packs, sources, taxa, regionSets, taxonRegions } = makeLibrary();
    const manifest = {
      schemaVersion: 6,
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
