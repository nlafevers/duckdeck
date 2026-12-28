import { z } from 'zod';
import { sourceUrlOf } from '../../src/content/inaturalist';
import type { Curation, Taxon } from '../../src/content/schema';
import { observationSchema, type SharedPhotos } from '../../src/sharing/protocol';
import type { Query } from './accounts';

/* Takes the photos that players shared over from the database of the results service (D-105). */

const rowSchema = z.object({ seq: z.int(), observation: observationSchema, taxon: z.string() });

/** Adds what is new to the list, without the observations that the content already uses. */
export async function addSharedPhotos(
  query: Query,
  { after, photos }: SharedPhotos,
  curations: readonly Pick<Curation, 'photos'>[],
  pageSize = 1000,
): Promise<{ list: SharedPhotos; added: SharedPhotos['photos'] }> {
  const known = new Set([
    ...photos.map(({ observation }) => sourceUrlOf(observation)),
    ...curations.flatMap((curation) => curation.photos.map(({ sourceUrl }) => sourceUrl)),
  ]);
  const added: SharedPhotos['photos'] = [];
  let last = after;
  for (;;) {
    const rows = z
      .array(rowSchema)
      .parse(
        await query(
          'SELECT seq, observation, taxon FROM shared_photos WHERE seq > ? ORDER BY seq LIMIT ?',
          [last, pageSize],
        ),
      );
    for (const { seq, observation, taxon } of rows) {
      last = seq;
      if (!known.has(sourceUrlOf(observation))) added.push({ observation, taxon });
    }
    if (rows.length < pageSize) break;
  }
  return { list: { after: last, photos: [...photos, ...added] }, added };
}

/** The part of the pull request about shared photos. */
export function describeSharedPhotos(
  added: SharedPhotos['photos'],
  taxa: readonly Pick<Taxon, 'id' | 'commonName'>[],
): string {
  const nameOf = (id: string) => taxa.find((taxon) => taxon.id === id)?.commonName ?? id;
  return [
    '## Photos from players',
    '',
    `Players shared ${String(added.length)} new ${added.length === 1 ? 'observation' : 'observations'}. Merging this only puts them on the list. They join the game after somebody has looked at them (see \`content/README.md\`).`,
    '',
    ...added.map(({ observation, taxon }) => `- [${nameOf(taxon)}](${sourceUrlOf(observation)})`),
  ].join('\n');
}
