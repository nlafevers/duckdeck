import { toCards, toPhotos } from './curation';
import { findIntegrityProblems, type ContentLibrary } from './integrity';
import { findCardProblems, findPhotoProblems } from './photos';
import { packManifestSchema, type PackManifest } from './schema';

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
  const { pack, sources, taxa, regionSets, taxonRegions, photos, cards } = manifest;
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
    }),
    ...findPhotoProblems(photos, taxa),
    ...findCardProblems(cards, photos),
    ...pack.taxa
      .filter((id) => !photographed.has(id))
      .map((id) => `Pack ${pack.id}: taxon ${id} has no photos`),
  ];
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
  const curations = library.curations.filter(({ taxon }) => inPack.has(taxon));
  const taxonRegions = library.taxonRegions.filter(({ taxon }) => inPack.has(taxon));
  const cited = new Set([...library.regionSets, ...taxonRegions].flatMap(({ sources }) => sources));

  const result = packManifestSchema.safeParse({
    schemaVersion: 4,
    version,
    pack,
    sources: library.sources.filter(({ id }) => cited.has(id)),
    regionSets: library.regionSets,
    taxa: library.taxa
      .filter(({ id }) => inPack.has(id))
      .map((taxon) => ({
        ...taxon,
        lookAlikes: taxon.lookAlikes.filter((id) => inPack.has(id)),
      })),
    taxonRegions,
    photos: curations.flatMap(toPhotos),
    cards: toCards(curations),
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
