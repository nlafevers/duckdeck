// @vitest-environment node
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildPackManifest } from '../../src/content/manifest';
import { listDifficulties } from '../../src/content/manifest-report';
import { findStatus } from '../../src/content/regulations';
import { otherForm } from '../../src/content/schema';
import { createPlayer } from '../../src/engine/player';
import { createChallenge, defaultChallenge, listBirdSets } from '../../src/challenge/challenge';
import { buildDeck } from '../../src/game/deck';
import { listFilterOptions, selectAll } from '../../src/game/filters';
import { seededRandom } from '../../src/game/random';
import { createRound } from '../../src/learning/round';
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

  it('has bag limits for every state of the four flyways (DD-5.4)', () => {
    const states = library.regionSets
      .flatMap(({ regions }) => regions)
      .filter(({ kind }) => kind === 'state')
      .map(({ id }) => id);
    expect(states).toHaveLength(49);
    expect(library.regulations.states.map(({ region }) => region).sort()).toEqual(states.sort());
  });

  it('compares every state with federal limits (D-108)', () => {
    const areas = library.regulations.ceilings.map(({ region }) => region);
    expect([...areas].sort()).toEqual([
      'atlantic-flyway',
      'central-flyway',
      'mississippi-flyway',
      'pacific-flyway',
      'us-ak',
    ]);
    for (const { region } of library.regulations.states) {
      const compared = [region, ...parentsOf(region)].filter((id) => areas.includes(id));
      expect(compared, region).not.toEqual([]);
    }
  });

  it.each(['us-co', 'us-mt', 'us-nm', 'us-wy'])(
    'names both limits where the two flyways of %s differ',
    (region) => {
      const bags = library.regulations.states.find((state) => state.region === region)?.bags;
      const ducks = bags?.find(({ id }) => id === 'ducks');
      expect(ducks?.limit).toBe(6);
      expect(ducks?.note).toContain(', 7 are allowed');
      const scaup = ducks?.rules.find(({ taxa }) => taxa.includes('lesser-scaup'));
      expect(scaup?.limit).toBe(1);
      expect(scaup?.note).toContain(', 2 are allowed');
    },
  );

  it.each([
    ['us-me', 'barrows-goldeneye', 'closed'],
    ['us-me', 'common-goldeneye', 'huntable'],
    ['us-me', 'common-eider', 'restricted'],
    ['us-tx', 'sandhill-crane', 'restricted'],
    ['us-ar', 'sandhill-crane', 'closed'],
    ['us-tx', 'whooping-crane', 'protected'],
    ['us-ca', 'trumpeter-swan', 'protected'],
    ['us-ca', 'mallard', 'restricted'],
    ['us-al', 'king-rail', 'huntable'],
    ['us-ky', 'king-rail', 'protected'],
    ['us-in', 'virginia-rail', 'closed'],
    ['us-mi', 'purple-gallinule', 'closed'],
    ['us-tn', 'sandhill-crane', 'restricted'],
    ['us-oh', 'sandhill-crane', 'closed'],
    ['us-nc', 'tundra-swan', 'restricted'],
    ['us-nc', 'trumpeter-swan', 'closed'],
    ['us-de', 'mute-swan', 'restricted'],
    ['us-md', 'tundra-swan', 'closed'],
    ['us-fl', 'greater-white-fronted-goose', 'closed'],
    ['us-ga', 'brant', 'closed'],
    ['us-nj', 'king-rail', 'closed'],
    ['us-nj', 'clapper-rail', 'huntable'],
    ['us-wv', 'common-eider', 'closed'],
    ['us-nd', 'tundra-swan', 'restricted'],
    ['us-nd', 'trumpeter-swan', 'closed'],
    ['us-mt', 'trumpeter-swan', 'restricted'],
    ['us-wy', 'trumpeter-swan', 'closed'],
    ['us-ne', 'sandhill-crane', 'closed'],
    ['us-co', 'sora', 'huntable'],
    ['us-mt', 'sora', 'closed'],
    ['us-ok', 'purple-gallinule', 'huntable'],
    ['us-ak', 'harlequin-duck', 'huntable'],
    ['us-ak', 'king-eider', 'restricted'],
    ['us-ak', 'long-tailed-duck', 'restricted'],
    ['us-ak', 'emperor-goose', 'closed'],
    ['us-ak', 'american-coot', 'closed'],
    ['us-az', 'mexican-duck', 'restricted'],
    ['us-id', 'trumpeter-swan', 'restricted'],
    ['us-id', 'brant', 'closed'],
    ['us-nv', 'common-gallinule', 'huntable'],
    ['us-or', 'brant', 'restricted'],
    ['us-ut', 'trumpeter-swan', 'closed'],
    ['us-wa', 'harlequin-duck', 'restricted'],
    ['us-wa', 'tundra-swan', 'protected'],
  ])('knows that in %s, the %s is %s', (region, taxon, status) => {
    const { federal, states } = library.regulations;
    const state = states.find((entry) => entry.region === region);
    if (!federal || !state) throw new Error(`There are no rules for ${region}`);
    const found = findStatus(taxon, state, federal);
    expect(found?.status).toBe(status);
    expect(found?.sources.length).toBeGreaterThan(0);
  });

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

const core = buildPackManifest(library, 'ducks-and-coots', '0.1.0');

describe('core pack', () => {
  const { pack, photos, cards } = core;

  it('has at least five photos of every bird', () => {
    const counts = pack.taxa.map((id) => photos.filter(({ taxon }) => taxon === id).length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(5);
  });

  it('credits the author of every photo and links to its source', () => {
    for (const { id, attribution, author, license, source, sourceUrl } of photos) {
      expect(sourceUrl, id).toMatch(/^https:/);
      if (source === 'usfws') {
        expect(attribution, id).toContain(author);
        expect(attribution, id).toMatch(/USFWS|U\.S\. Fish and Wildlife Service/);
        continue;
      }
      if (source === 'wikimedia-commons') {
        expect(attribution, id).toContain(author);
        expect(attribution, id).toMatch(/, (CC0 1\.0|CC BY \d\.\d|public domain), via Wikimedia/);
        continue;
      }
      if (source === 'artsobservasjoner') {
        expect(attribution, id).toBe(`${author}, CC BY 4.0, via Artsobservasjoner`);
        continue;
      }
      if (source === 'us-government') {
        expect(attribution, id).toContain(author);
        expect(attribution, id).toMatch(/USGS|U\.S\. Geological Survey/);
        continue;
      }
      // iNaturalist credits some people by their login, so this does not look for the author.
      expect(attribution, id).toMatch(
        /^\(c\) \S.*, some rights reserved|^\S.*, no rights reserved/,
      );
      expect(attribution, id).toContain(license === 'CC0-1.0' ? 'CC0' : 'CC BY');
    }
  });

  it('has at least one card for every photo', () => {
    expect(new Set(cards.map(({ photo }) => photo))).toEqual(new Set(photos.map(({ id }) => id)));
  });

  const difficulties = listDifficulties(core);

  it('never rates cropped cards of birds that are not close harder than the whole photo', () => {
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
      expect(difficulty, id).toBeLessThanOrEqual(whole.get(photo) ?? 0);
    }
  });

  it('has cards from easy to hard, with the average near zero', () => {
    const steps = difficulties.map(({ difficulty }) => difficulty);
    expect(Math.min(...steps)).toBeLessThan(-1.5);
    expect(Math.max(...steps)).toBeGreaterThan(1.5);
    const average = steps.reduce((sum, value) => sum + value, 0) / steps.length;
    // D-072 says when to move zero.
    expect(Math.abs(average)).toBeLessThan(0.25);
  });

  it.each(flywayIds)('has enough photos and species for a round in the %s', (flyway) => {
    const filters = { flyways: [flyway], packs: [pack.id], distantLookAlikes: false };
    expect(createRound(buildDeck([core], filters)).questions).toHaveLength(10);
  });
});

const geese = buildPackManifest(library, 'geese-and-brant', '0.1.0');

describe('Geese & Brant pack', () => {
  const { pack, photos, taxa } = geese;

  it('has at least 20 photos of every goose', () => {
    const counts = pack.taxa.map((id) => photos.filter(({ taxon }) => taxon === id).length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(20);
  });

  it('has at least 10 photos of every form that it asks about', () => {
    const forms = taxa.flatMap((taxon) => taxon.forms?.listed ?? []);
    expect(forms).toHaveLength(5);
    for (const { id } of forms) {
      expect(photos.filter(({ tags }) => tags.form === id).length, id).toBeGreaterThanOrEqual(10);
    }
  });

  it('has photos of other forms too, wherever that is one of the answers', () => {
    for (const { id, forms } of taxa) {
      if (!forms?.hasOthers) continue;
      const others = photos.filter(({ taxon, tags }) => taxon === id && tags.form === otherForm);
      expect(others.length, id).toBeGreaterThanOrEqual(5);
    }
  });

  it('has easy, medium, and hard cards', () => {
    const steps = listDifficulties(geese).map(({ difficulty }) => difficulty);
    expect(Math.min(...steps)).toBeLessThan(-1);
    expect(Math.max(...steps)).toBeGreaterThan(1.5);
  });

  it.each([
    ['pacific-flyway', 10],
    ['atlantic-flyway', 10],
  ])('fills a round on its own in the %s', (flyway, count) => {
    const filters = { flyways: [flyway], packs: [pack.id], distantLookAlikes: false };
    expect(createRound(buildDeck([geese], filters)).questions).toHaveLength(count);
  });

  it('asks players about the forms, but never about the sex of a goose', () => {
    const deck = buildDeck([geese], selectAll(listFilterOptions([geese])));
    const subjects = new Set(
      Array.from({ length: 10 }, (_, seed) =>
        createRound(deck, { player: createPlayer('average'), random: seededRandom(seed) }),
      ).flatMap(({ questions }) =>
        questions.flatMap(({ parts }) => parts.map(({ asked }) => asked.subject)),
      ),
    );
    expect(subjects).toContain('form');
    expect(subjects).not.toContain('sex');
    expect(subjects).not.toContain('eclipse');
  });
});

describe.each([
  { id: 'swans-and-cranes', count: 7, look: ['trumpeter-swan', 'whooping-crane'] },
  { id: 'marsh-birds', count: 16, look: ['black-rail', 'ridgways-rail'] },
  { id: 'loons-grebes-and-cormorants', count: 22, look: ['common-loon', 'anhinga'] },
])('$id pack', ({ id, count, look }) => {
  const manifest = buildPackManifest(library, id, '0.1.0');
  const { pack, photos } = manifest;

  it('has all its birds, with the protected look-alikes', () => {
    expect(pack.taxa).toHaveLength(count);
    expect(pack.taxa).toEqual(expect.arrayContaining(look));
  });

  it('has at least 10 photos of every bird', () => {
    for (const taxon of pack.taxa) {
      expect(photos.filter((photo) => photo.taxon === taxon).length, taxon).toBeGreaterThanOrEqual(
        10,
      );
    }
  });

  it('has easy, medium, and hard cards', () => {
    const steps = listDifficulties(manifest).map(({ difficulty }) => difficulty);
    expect(Math.min(...steps)).toBeLessThan(-1);
    expect(Math.max(...steps)).toBeGreaterThan(1.5);
  });

  it.each(flywayIds)('fills a round on its own in the %s', (flyway) => {
    const filters = { flyways: [flyway], packs: [pack.id], distantLookAlikes: false };
    expect(createRound(buildDeck([manifest], filters)).questions).toHaveLength(10);
  });

  it('never asks for the sex of a bird', () => {
    const deck = buildDeck([manifest], selectAll(listFilterOptions([manifest])));
    const subjects = Array.from({ length: 10 }, (_, seed) =>
      createRound(deck, { player: createPlayer('average'), random: seededRandom(seed) }),
    ).flatMap(({ questions }) =>
      questions.flatMap(({ parts }) => parts.map(({ asked }) => asked.subject)),
    );
    expect(subjects).not.toContain('sex');
    expect(subjects).not.toContain('eclipse');
  });
});

describe('ID challenges with the core pack', () => {
  const deck = buildDeck([core], selectAll(listFilterOptions([core])));
  const sets = listBirdSets(deck, library.lookAlikeGroups);

  function setOf(id: string) {
    const set = sets.find((entry) => entry.id === id);
    if (!set) throw new Error(`There is no set ${id}`);
    return set;
  }

  it('can draw from every look-alike group, all birds, and the rare ones', () => {
    const groups = library.lookAlikeGroups
      .filter(({ taxa }) => taxa.some((id) => core.pack.taxa.includes(id)))
      .map(({ id }) => id);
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
  const pacific = new Set(
    library.taxonRegions
      .filter(({ region }) => region === 'pacific-flyway')
      .map(({ taxon }) => taxon),
  );
  const absent = corePack().taxa.filter((id) => !pacific.has(id));

  function drawQuestions(distantLookAlikes: boolean) {
    const everything = selectAll(listFilterOptions([core]));
    const filters = { ...everything, flyways: ['pacific-flyway'], distantLookAlikes };
    const deck = buildDeck([core], filters);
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
    // The cache holds the smaller copies of all photos, which would take seconds to copy.
    const cache = path.join(contentDir, '.cache');
    await cp(contentDir, dir, { recursive: true, filter: (source) => source !== cache });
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
