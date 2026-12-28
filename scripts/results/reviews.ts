import { z } from 'zod';
import { privacyVersion } from '../../src/account/protocol';
import type { CuratedPhoto, Curation, PhotoTags, Taxon } from '../../src/content/schema';
import type { Corrections, EngineCard } from '../../src/engine/difficulty';
import { fewestPlayersForPart } from '../../src/engine/many-players';
import { replayAnswers } from '../../src/engine/player';
import type { CountedPart, PlayerAnswers } from '../../src/engine/shared-answers';
import { countVotes, labelTrust, type Question, type Result } from '../../src/engine/votes';
import { reviewSchema, type Review } from '../../src/review/protocol';
import { isUncertain, listOpenTraits } from '../../src/review/uncertain';
import type { Query } from './accounts';

/*
 * Counts what players say about uncertain photos (D-106). Players can only confirm a label. When
 * they name another bird, the photo stays out of the game.
 */

export interface PlayerReview extends Review {
  /** The same number that the player's answers have. */
  player: string;
}

/** Players who have not practiced are left out, because nobody knows how well they know birds. */
const nextReviews = `
  SELECT player, photo, species, sex, age, eclipse FROM (
    SELECT reviews.*,
      (SELECT MIN(seq) FROM batches WHERE batches.account = reviews.account) AS player
    FROM reviews JOIN accounts ON accounts.id = reviews.account
    WHERE accounts.agreed >= ?
  )
  WHERE player IS NOT NULL AND (player > ? OR (player = ? AND photo > ?))
  ORDER BY player, photo LIMIT ?`;

const rowSchema = reviewSchema.extend({ player: z.int() });

/** Everything that players said. The IDs of accounts stay in the database. */
export async function loadReviews(query: Query, pageSize = 1000): Promise<PlayerReview[]> {
  const reviews: PlayerReview[] = [];
  let last = { player: 0, photo: '' };
  for (;;) {
    const rows = z
      .array(rowSchema)
      .parse(
        await query(nextReviews, [privacyVersion, last.player, last.player, last.photo, pageSize]),
      );
    for (const { player, photo, ...parts } of rows) {
      const told = Object.entries(parts).filter(([, value]) => value !== null);
      reviews.push({ species: null, ...Object.fromEntries(told), player: String(player), photo });
      last = { player, photo };
    }
    if (rows.length < pageSize) return reviews;
  }
}

/** A photo whose bird is now clear to players. */
export interface Verdict extends Result {
  photo: string;
  label: string;
  /** What players agree on besides the species. */
  tags: Partial<PhotoTags>;
}

const newTags = {
  sex: { drake: { sex: 'male' }, hen: { sex: 'female' } },
  age: { adult: { age: 'adult' }, young: { age: 'juvenile' } },
  eclipse: { yes: { plumage: 'eclipse' }, no: { plumage: 'breeding' } },
} as const satisfies Record<string, Record<string, Partial<PhotoTags>>>;

/** How sure we are of the species before players vote. */
function expectSpecies({ doubt }: CuratedPhoto, label: string): Question['before'] {
  if (!doubt) return new Map([[label, labelTrust]]);
  // Players doubted it before, so the label is worth no more than the bird that they named.
  return new Map([
    [label, labelTrust / 2],
    [doubt.pickedInstead, labelTrust / 2],
  ]);
}

export function countReviews(
  reviews: readonly PlayerReview[],
  players: readonly PlayerAnswers[],
  { curations, taxa, cards }: ReviewedContent,
  corrections: Corrections,
): Verdict[] {
  const voters = new Set(reviews.map(({ player }) => player));
  const known = new Map(
    players
      .filter(({ player }) => voters.has(player))
      .map(({ player, level, answers }) => {
        const votedAt = answers.reduce((last, { answeredAt }) => Math.max(last, answeredAt), 0);
        return [player, { player: replayAnswers(answers, cards, { level, corrections }), votedAt }];
      }),
  );
  const byPhoto = Map.groupBy(reviews, ({ photo }) => photo);

  return curations.flatMap(({ taxon: label, photos }) => {
    const taxon = taxa.find(({ id }) => id === label);
    if (!taxon) return [];
    return photos.filter(isUncertain).flatMap((photo): Verdict[] => {
      const own = byPhoto.get(photo.id) ?? [];
      const crop = photo.crops[0]?.crop ?? null;
      const card = { id: photo.id, photo: photo.id, taxon, tags: photo.tags, crop };
      const count = (subject: keyof typeof newTags | 'species', before: Question['before']) =>
        countVotes(
          own.flatMap((review) => {
            const voter = known.get(review.player);
            const given = review[subject];
            return voter && given ? [{ ...voter, given }] : [];
          }),
          { card, subject, before },
          corrections,
        );
      const species = count('species', expectSpecies(photo, label));
      if (!species?.isClear) return [];
      return [{ ...species, photo: photo.id, label, tags: countTraits(photo, taxon, count) }];
    });
  });
}

export interface ReviewedContent {
  curations: readonly Curation[];
  taxa: readonly Taxon[];
  cards: ReadonlyMap<string, EngineCard>;
}

type Count = (subject: keyof typeof newTags, before: Question['before']) => Result | null;

/** Fills in what the photo's tags leave open, one trait after the other. */
function countTraits(photo: CuratedPhoto, taxon: Taxon, count: Count): Partial<PhotoTags> {
  const tags: Partial<PhotoTags> = {};
  for (const trait of listOpenTraits(photo, taxon)) {
    // The sex may have settled the plumage, as in a hen.
    if (!listOpenTraits({ tags: { ...photo.tags, ...tags } }, taxon).includes(trait)) continue;
    const values: Record<string, Partial<PhotoTags>> = newTags[trait];
    const result = count(trait, new Map(Object.keys(values).map((value) => [value, 0.5])));
    if (result?.isClear) Object.assign(tags, values[result.answer]);
  }
  // The answer about the plumage says something only about drakes.
  if ({ ...photo.tags, ...tags }.sex !== 'male') delete tags.plumage;
  return tags;
}

/** Whether players confirmed the label, and nobody on iNaturalist names another bird. */
function isConfirmed({ answer, label }: Verdict, { identifications }: CuratedPhoto): boolean {
  return answer === label && (identifications?.disagreeing ?? 0) === 0;
}

/** Puts confirmed photos into the packs, marked as new. */
export function releaseConfirmed(
  curations: readonly Curation[],
  verdicts: readonly Verdict[],
  today: string,
): Curation[] {
  const byPhoto = new Map(verdicts.map((verdict) => [verdict.photo, verdict]));
  return curations.map(({ taxon, photos }) => ({
    taxon,
    photos: photos.map((photo) => {
      const verdict = byPhoto.get(photo.id);
      if (!verdict || !isConfirmed(verdict, photo)) return photo;
      const { agreeing, voted, tags } = verdict;
      const released: CuratedPhoto = {
        ...photo,
        labelStatus: 'agreed',
        isNew: true,
        tags: { ...photo.tags, ...tags },
        review: { agreeing, voted, found: today },
      };
      delete released.heldBack;
      return released;
    }),
  }));
}

/** Takes the mark off new photos that enough players have answered (D-107). */
export function settleNew(
  curations: readonly Curation[],
  counted: readonly CountedPart[],
): Curation[] {
  const playersOf = new Map<string, Set<string>>();
  for (const { card, player } of counted) {
    playersOf.set(card.photo, (playersOf.get(card.photo) ?? new Set()).add(player));
  }
  return curations.map(({ taxon, photos }) => ({
    taxon,
    photos: photos.map((photo) => {
      if (!photo.isNew || (playersOf.get(photo.id)?.size ?? 0) < fewestPlayersForPart) return photo;
      const settled = { ...photo };
      delete settled.isNew;
      return settled;
    }),
  }));
}

/** The part of the report about uncertain photos. It only holds totals over several players. */
export function describeReviews(
  verdicts: readonly Verdict[],
  curations: readonly Curation[],
  taxa: readonly Taxon[],
): string {
  const nameOf = (id: string) => taxa.find((taxon) => taxon.id === id)?.commonName ?? id;
  const photos = new Map(curations.flatMap((entry) => entry.photos).map((p) => [p.id, p]));
  const lines = verdicts.flatMap((verdict) => {
    const photo = photos.get(verdict.photo);
    if (!photo) return [];
    const { answer, label, agreeing, voted } = verdict;
    const count = `${String(agreeing)} of ${String(voted)} players`;
    const link = `[${photo.id}](${photo.sourceUrl})`;
    return [
      isConfirmed(verdict, photo)
        ? `- ${link}: ${count} confirm ${nameOf(label)}. It joins the game as a new photo.`
        : answer === label
          ? `- ${link}: ${count} confirm ${nameOf(label)}, but somebody on iNaturalist disagrees. It stays out.`
          : `- ${link}: ${count} say ${nameOf(answer)} instead of ${nameOf(label)}. It stays out.`,
    ];
  });
  const text =
    lines.length > 0 ? lines.join('\n') : 'None. The answers so far do not settle any photo.';
  return `## Uncertain photos that players named\n\n${text}`;
}

/** How many photos are new, and how many are not any longer. */
export function describeSettled(before: readonly Curation[], after: readonly Curation[]): string {
  const count = (curations: readonly Curation[]) =>
    new Set(curations.flatMap(({ photos }) => photos.filter((p) => p.isNew).map(({ id }) => id)));
  const [old, now] = [count(before), count(after)];
  const settled = [...old].filter((id) => !now.has(id)).length;
  return `## New photos\n\n${String(now.size)} photos are marked as new. ${String(settled)} lost the mark, because at least ${String(fewestPlayersForPart)} players have answered them.`;
}
