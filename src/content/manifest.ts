import { applyLookAlikeChanges } from '../engine/look-alikes';
import { listReleased, toCards, toPhotos } from './curation';
import { findIntegrityProblems, type ContentLibrary } from './integrity';
import { findCardProblems, findPhotoProblems } from './photos';
import { packManifestSchema, type DifficultyRecords, type PackManifest } from './schema';

export class PackBuildError extends Error {
  constructor(readonly problems: string[]) {
    super(
      `The pack could not be built:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`,
    );
    this.name = 'PackBuildError';
  }
}

/** Checks references inside a manifest that already matches its schema. */
export function findManifestProblems(manifest: PackManifest): string[] {
  const { pack, sources, taxa, regionSets, taxonRegions, photos, cards, difficulty } = manifest;
  const photographed = new Set(photos.map((photo) => photo.taxon));
  return [
    ...findIntegrityProblems({
      packs: [pack],
      sources,
      taxa,
      lookAlikeGroups: [],
      regionSets,
      taxonRegions,
      curations: [],
      difficulty,
      lookAlikeChanges: { added: [], removed: [] },
      regulations: { federal: null, states: [], ceilings: [] },
      photoSearches: { searches: [], gaps: [] },
    }),
    ...findPhotoProblems(photos, taxa),
    ...photos
      .filter(({ labelStatus }) => labelStatus === 'unverified')
      .map(({ id }) => `Photo ${id}: is unverified, so it cannot be in a pack`),
    ...findCardProblems(cards, photos),
    ...pack.taxa
      .filter((id) => !photographed.has(id))
      .map((id) => `Pack ${pack.id}: taxon ${id} has no photos`),
  ];
}

/** The worked-out difficulties that a pack can use: its own birds and photos, and all questions. */
function pickDifficulty(
  { bird, view, photo, question }: DifficultyRecords,
  taxa: ReadonlySet<string>,
  photos: ReadonlySet<string>,
): DifficultyRecords {
  /** Keys look like "species:mallard/hen" and "species:mallard-inat-1". */
  const nameIn = (key: string) => key.slice(key.indexOf(':') + 1).split('/')[0] ?? '';
  const pick = (records: typeof bird, names: ReadonlySet<string>) =>
    Object.fromEntries(Object.entries(records).filter(([key]) => names.has(nameIn(key))));
  return { bird: pick(bird, taxa), view, photo: pick(photo, photos), question };
}

/**
 * Collects everything one pack needs into a manifest, and validates it. Look-alikes outside the
 * pack are dropped, so a manifest never refers to a taxon it does not contain.
 */
export function buildPackManifest(
  library: ContentLibrary,
  packId: string,
  version: string,
): PackManifest {
  const pack = library.packs.find(({ id }) => id === packId);
  if (!pack) throw new PackBuildError([`Pack ${packId} does not exist`]);

  const inPack = new Set(pack.taxa);
  const curations = listReleased(library.curations).filter(({ taxon }) => inPack.has(taxon));
  const photos = curations.flatMap(toPhotos);
  const taxonRegions = library.taxonRegions.filter(({ taxon }) => inPack.has(taxon));
  const ownTaxa = library.taxa.filter(({ id }) => inPack.has(id));
  const cited = new Set(
    [
      ...ownTaxa,
      ...ownTaxa.flatMap(({ forms }) => forms?.listed ?? []),
      ...library.regionSets,
      ...taxonRegions,
    ].flatMap(({ sources }) => sources),
  );

  const result = packManifestSchema.safeParse({
    schemaVersion: 8,
    version,
    pack,
    sources: library.sources.filter(({ id }) => cited.has(id)),
    regionSets: library.regionSets,
    taxa: ownTaxa.map((taxon) => ({
      ...taxon,
      lookAlikes: applyLookAlikeChanges(taxon, library.lookAlikeChanges).filter((id) =>
        inPack.has(id),
      ),
    })),
    taxonRegions,
    photos,
    cards: toCards(curations),
    difficulty: pickDifficulty(library.difficulty, inPack, new Set(photos.map(({ id }) => id))),
  });
  if (!result.success) {
    throw new PackBuildError(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }

  const problems = findManifestProblems(result.data);
  if (problems.length > 0) throw new PackBuildError(problems);
  return result.data;
}
