// @vitest-environment node
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildPackManifest } from '../../src/content/manifest';
import { makeCuratedPhoto } from '../../src/content/fixtures';
import { listDifficulties } from '../../src/content/manifest-report';
import { createPlayer } from '../../src/engine/player';
import { createChallenge, defaultChallenge, listBirdSets } from '../../src/game/challenge';
import { buildDeck } from '../../src/game/deck';
import { listFilterOptions, resolveFilters } from '../../src/game/filters';
import { createRound } from '../../src/game/round';
import { contentDir, loadContent } from './load';
import { validateContent } from './validate';

const { library } = await loadContent();
const flywayIds = ['atlantic-flyway', 'mississippi-flyway', 'central-flyway', 'pacific-flyway'];

function corePack() {
  const pack = library.packs.find(({ id }) => id === 'ducks-and-coots');
  if (!pack) throw new Error('The core pack is missing');
  return pack;
}

function parentsOf(regionId: string): string[] {
  const regions = library.regionSets.flatMap((set) => set.regions);
  return regions.find(({ id }) => id === regionId)?.parents.map(({ region }) => region) ?? [];
}

describe('repository content', () => {
  it('is valid', async () => {
    expect(await validateContent()).toEqual([]);
  });

  it('covers all four flyways with the core pack', () => {
    const core = new Set(corePack().taxa);
    for (const flyway of flywayIds) {
      const taxa = library.taxonRegions.filter(
        ({ taxon, region }) => region === flyway && core.has(taxon),
      );
      expect(taxa.length, flyway).toBeGreaterThan(0);
    }
  });

  it.each([
    'stellers-eider',
    'spectacled-eider',
    'barrows-goldeneye',
    'common-goldeneye',
    'harlequin-duck',
    'mottled-duck',
    'mexican-duck',
    'mallard',
    'american-black-duck',
    'fulvous-whistling-duck',
    'black-bellied-whistling-duck',
  ])('includes %s, a look-alike named in DESIGN.md §3.2', (id) => {
    expect(corePack().taxa).toContain(id);
    expect(library.taxa.find((taxon) => taxon.id === id)?.lookAlikes).not.toEqual([]);
  });

  it('lists Eurasian Wigeon as rare wherever it occurs', () => {
    const records = library.taxonRegions.filter(({ taxon }) => taxon === 'eurasian-wigeon');
    expect(records.length).toBeGreaterThan(0);
    expect(new Set(records.map(({ abundance }) => abundance))).toEqual(new Set(['rare']));
  });

  it.each(['us-mt', 'us-wy', 'us-co', 'us-nm'])(
    'places %s in both the Central and Pacific Flyways',
    (state) => {
      expect(parentsOf(state)).toEqual(['central-flyway', 'pacific-flyway']);
    },
  );

  it('places every Canadian province and territory in at least one flyway', () => {
    const codes = 'ab bc mb nb nl ns nt nu on pe qc sk yt'.split(' ');
    for (const code of codes) {
      expect(parentsOf(`ca-${code}`), code).not.toEqual([]);
    }
  });

  it('includes every U.S. state except Hawaii, which is in no flyway', () => {
    const states = library.regionSets
      .flatMap((set) => set.regions)
      .filter(({ kind }) => kind === 'state');
    expect(states).toHaveLength(49);
    expect(states.map(({ name }) => name)).not.toContain('Hawaii');
  });
});

describe('development pack', () => {
  const manifest = buildPackManifest(library, 'development', '0.1.0');
  const { pack, taxa, photos, cards } = manifest;

  it('has at least 40 photos across at least 10 taxa', () => {
    expect(photos.length).toBeGreaterThanOrEqual(40);
    expect(new Set(photos.map(({ taxon }) => taxon)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(photos.map(({ taxon }) => taxon))).toEqual(new Set(pack.taxa));
  });

  it('credits the author of every photo and links to its source', () => {
    for (const { id, author, attribution, license, sourceUrl } of photos) {
      expect(attribution, id).toContain(author);
      expect(attribution, id).toContain(license === 'CC0-1.0' ? 'CC0' : 'CC BY');
      expect(sourceUrl, id).toMatch(/^https:/);
    }
  });

  it('has at least one card for every photo', () => {
    expect(new Set(cards.map(({ photo }) => photo))).toEqual(new Set(photos.map(({ id }) => id)));
  });

  const difficulties = listDifficulties(manifest);

  it('rates cropped cards of birds that are not close easier than the whole photo', () => {
    const whole = new Map(
      difficulties
        .filter(({ id, photo }) => id === `${photo}-full`)
        .map(({ photo, difficulty }) => [photo, difficulty]),
    );
    const cropped = difficulties.filter(
      ({ crop, photo }) =>
        crop !== null &&
        whole.has(photo) &&
        photos.find(({ id }) => id === photo)?.tags.distance !== 'close',
    );
    expect(cropped.length).toBeGreaterThan(10);
    for (const { id, photo, difficulty } of cropped) {
      expect(difficulty, id).toBeLessThan(whole.get(photo) ?? 0);
    }
  });

  it('has cards from easy to hard, with the average near zero', () => {
    const steps = difficulties.map(({ difficulty }) => difficulty);
    expect(Math.min(...steps)).toBeLessThan(-1.5);
    expect(Math.max(...steps)).toBeGreaterThan(1.5);
    const average = steps.reduce((sum, value) => sum + value, 0) / steps.length;
    expect(Math.abs(average)).toBeLessThan(0.5);
  });

  it('includes a look-alike pair', () => {
    expect(taxa.find(({ id }) => id === 'greater-scaup')?.lookAlikes).toContain('lesser-scaup');
  });

  it.each(flywayIds)('has enough photos and species for a round in the %s', (flyway) => {
    const filters = { flyways: [flyway], packs: ['development'], distantLookAlikes: false };
    expect(createRound(buildDeck([manifest], filters)).questions).toHaveLength(10);
  });
});

/** Most core species have no photos yet, so each gets three made-up ones. */
function buildCorePack() {
  const curations = corePack().taxa.map((taxon, index) => ({
    taxon,
    photos: [1, 2, 3].map((photo) => makeCuratedPhoto(index * 10 + photo)),
  }));
  return buildPackManifest({ ...library, curations }, 'ducks-and-coots', '0.1.0');
}

describe('ID challenges with the core pack', () => {
  const manifest = buildCorePack();
  const deck = buildDeck([manifest], resolveFilters(listFilterOptions([manifest]), null));
  const sets = listBirdSets(deck, library.lookAlikeGroups);

  function setOf(id: string) {
    const set = sets.find((entry) => entry.id === id);
    if (!set) throw new Error(`There is no set ${id}`);
    return set;
  }

  it('can draw from every look-alike group, all birds, and the rare ones', () => {
    const groups = library.lookAlikeGroups.map(({ id }) => id);
    expect(sets.map(({ id }) => id)).toEqual(['all', 'rare', ...groups]);
  });

  it('draws and offers only scaup and their look-alikes in a Scaup challenge', () => {
    const scaup = ['greater-scaup', 'lesser-scaup', 'redhead', 'ring-necked-duck', 'tufted-duck'];
    const settings = { ...defaultChallenge, birds: 'scaup' };
    const options = { length: 10, player: createPlayer() };
    const questions = Array.from({ length: 20 }, () =>
      createChallenge(deck, setOf('scaup'), settings, options),
    ).flat();
    expect(questions).toHaveLength(200);
    expect(new Set(questions.map(({ taxon }) => taxon.id))).toEqual(new Set(scaup));
    for (const { choices } of questions) {
      expect(choices.map(({ id }) => id).sort()).toEqual(scaup);
    }
  });

  it('draws rare birds, such as the protected eiders, with the birds they resemble', () => {
    const ids = setOf('rare').taxa.map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining(['stellers-eider', 'spectacled-eider']));
    expect(ids).toEqual(expect.arrayContaining(['american-wigeon', 'mallard']));
    expect(ids).not.toContain('ruddy-duck');
  });
});

describe('the core pack with only the Pacific Flyway selected', () => {
  const manifest = buildCorePack();
  const pacific = new Set(
    library.taxonRegions
      .filter(({ region }) => region === 'pacific-flyway')
      .map(({ taxon }) => taxon),
  );
  const absent = corePack().taxa.filter((id) => !pacific.has(id));

  function drawQuestions(distantLookAlikes: boolean) {
    const everything = resolveFilters(listFilterOptions([manifest]), null);
    const filters = { ...everything, flyways: ['pacific-flyway'], distantLookAlikes };
    const deck = buildDeck([manifest], filters);
    const player = createPlayer('average');
    return Array.from({ length: 50 }, () => createRound(deck, { player }).questions).flat();
  }

  it('never shows or offers a species that is absent there, in 500 cards', () => {
    expect(absent).toContain('american-black-duck');
    const questions = drawQuestions(false);
    expect(questions).toHaveLength(500);
    const seen = new Set(questions.flatMap(({ choices }) => choices.map(({ id }) => id)));
    expect(absent.filter((id) => seen.has(id))).toEqual([]);
  });

  it('offers absent species only as look-alikes when the player adds them', () => {
    const questions = drawQuestions(true);
    let offered = 0;
    for (const { taxon, choices } of questions) {
      expect(absent).not.toContain(taxon.id);
      for (const { id } of choices.filter((choice) => absent.includes(choice.id))) {
        expect(taxon.lookAlikes).toContain(id);
        offered += 1;
      }
    }
    expect(offered).toBeGreaterThan(0);
  });
});

describe('validateContent on a broken copy', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'duckdeck-content-'));
    await cp(contentDir, dir, { recursive: true });
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function edit(file: string, from: string, to: string) {
    const target = path.join(dir, file);
    const text = await readFile(target, 'utf8');
    expect(text).toContain(from);
    await writeFile(target, text.replace(from, to));
  }

  it('fails on a look-alike that does not exist', async () => {
    await edit('taxa/ducks-and-coots.json', '"barrows-goldeneye"', '"phantom-duck"');
    expect(await validateContent(dir)).toContain(
      'Taxon bufflehead: look-alike phantom-duck does not exist',
    );
  });

  it('fails on a value outside the schema, naming the file and field', async () => {
    await edit(
      'taxon-regions/ducks-and-coots.json',
      '"abundance": "rare"',
      '"abundance": "scarce"',
    );
    const problems = await validateContent(dir);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^taxon-regions\/ducks-and-coots\.json: \[\d+\]\.abundance: /);
  });

  it.each(['CC-BY-SA-4.0', 'CC-BY-NC-4.0', 'all-rights-reserved'])(
    'fails on a photo with the license %s',
    async (license) => {
      await edit('curation/mallard.json', '"license": "CC-BY-4.0"', `"license": "${license}"`);
      const problems = await validateContent(dir);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(/^curation\/mallard\.json: photos\[\d+\]\.license: /);
    },
  );

  it('fails on a file that is not JSON', async () => {
    await writeFile(path.join(dir, 'sources.json'), '{');
    expect((await validateContent(dir))[0]).toMatch(/^sources\.json: /);
  });
});
