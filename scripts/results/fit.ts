import type { Curation, PlayerResults, Taxon } from '../../src/content/schema';
import { formatTable, type Row } from '../../src/content/table';
import { toCorrections, toRecords } from '../../src/engine/corrections';
import {
  difficultyParts,
  rateDifficulty,
  rateQuestion,
  type Asked,
  type EngineCard,
} from '../../src/engine/difficulty';
import { fitDifficulty } from '../../src/engine/fit';
import { findSuspectLabels, type SuspectLabel } from '../../src/engine/labels';
import { findLookAlikeChanges } from '../../src/engine/look-alikes';
import {
  countPlayers,
  fewestPlayers,
  fewestPlayersForPart,
  leaveOutRarelyAnswered,
} from '../../src/engine/many-players';
import {
  countAnswers,
  type CountedPart,
  type PlayerAnswers,
} from '../../src/engine/shared-answers';

/*
 * Works out from all players' answers how hard photos and questions are, which birds are mixed up,
 * and which photos may have a wrong label (D-065, D-099). It always starts from the first guesses,
 * so the same answers give the same result.
 */

export interface Fit {
  /** Players who have answered anything, and those among them whose answers count. */
  received: number;
  counting: number;
  counted: readonly CountedPart[];
  /** Null while too few players count. */
  results: PlayerResults | null;
  suspects: SuspectLabel[];
}

/** Each player counts a photo once, however many parts the question had. */
function countPhotos(counted: readonly CountedPart[]): number {
  return new Set(counted.map(({ player, card }) => `${player} ${card.photo}`)).size;
}

export function fitResults(
  players: readonly PlayerAnswers[],
  cards: ReadonlyMap<string, EngineCard>,
  taxa: readonly Taxon[],
): Fit {
  const counted = countAnswers(players, cards);
  const counting = countPlayers(counted);
  const people = { received: players.length, counting, counted };
  if (counting < fewestPlayers) return { ...people, results: null, suspects: [] };
  const suspects = findSuspectLabels(counted);
  const doubted = new Set(suspects.map(({ photo }) => photo));
  // With a wrong label, the right name counts as a miss, and would make the two birds look alike.
  const trusted = counted.filter(({ card }) => !doubted.has(card.photo));
  return {
    ...people,
    results: {
      players: counting,
      answers: countPhotos(counted),
      difficulty: toRecords(leaveOutRarelyAnswered(fitDifficulty(counted), counted)),
      lookAlikes: findLookAlikeChanges(trusted, taxa),
    },
    suspects,
  };
}

/** Photos that nobody has doubted before. Those that were held back once have been looked at. */
export function findNewDoubts(
  suspects: readonly SuspectLabel[],
  curations: readonly Curation[],
): SuspectLabel[] {
  const settled = new Set(
    curations
      .flatMap(({ photos }) => photos)
      .filter(({ heldBack, doubt, labelStatus }) => heldBack || doubt || labelStatus === 'verified')
      .map(({ id }) => id),
  );
  return suspects.filter(({ photo }) => !settled.has(photo));
}

/** Takes doubted photos out of the packs (D-067). Returns only the taxa that change. */
export function holdBack(
  curations: readonly Curation[],
  doubts: readonly SuspectLabel[],
  today: string,
): Curation[] {
  const byPhoto = new Map(doubts.map((doubt) => [doubt.photo, doubt]));
  return curations
    .filter(({ photos }) => photos.some(({ id }) => byPhoto.has(id)))
    .map(({ taxon, photos }) => ({
      taxon,
      photos: photos.map((photo) => {
        const doubt = byPhoto.get(photo.id);
        if (!doubt) return photo;
        const { pickedInstead, picked, asked } = doubt;
        return {
          ...photo,
          heldBack: true as const,
          doubt: {
            pickedInstead,
            picked,
            asked,
            agreeing: photo.identifications?.agreeing ?? 0,
            found: today,
          },
        };
      }),
    }));
}

/** Smaller changes than this, in steps, are not worth a new version of the game. */
const smallestChange = 0.25;

/** Whether players would notice the difference. */
export function isWorthwhile(before: PlayerResults, after: PlayerResults): boolean {
  if (JSON.stringify(before.lookAlikes) !== JSON.stringify(after.lookAlikes)) return true;
  return difficultyParts.some((part) => {
    const [old, now] = [before.difficulty[part], after.difficulty[part]];
    return [...new Set([...Object.keys(old), ...Object.keys(now)])].some(
      (key) => Math.abs((now[key]?.value ?? 0) - (old[key]?.value ?? 0)) >= smallestChange,
    );
  });
}

/** How many photos the report lists. */
const mostPhotos = 10;
const naming: Asked = { subject: 'species', way: 'unlike' };
/** Rounds first, so that a tiny negative number does not become "-0.0". */
const steps = (value: number) => (Math.round(value * 10) / 10 + 0).toFixed(1);

/** Why nothing changes yet. */
export function describeShortage({ received, counting }: Fit): string {
  return `${String(counting)} of ${String(received)} players have answered enough to count. The difficulty of photos changes once ${String(fewestPlayers)} do.`;
}

/** What changed, as Markdown. It becomes public, so it only holds totals over several players. */
export function formatReport(
  { received, counted }: Fit,
  before: PlayerResults,
  after: PlayerResults,
  doubts: readonly SuspectLabel[],
  photoUrls: ReadonlyMap<string, string>,
  taxa: readonly Taxon[],
): string {
  const names = new Map(taxa.map(({ id, commonName }) => [id, commonName]));
  const nameOf = (id: string) => names.get(id) ?? id;
  const link = (photo: string) => {
    const url = photoUrls.get(photo);
    return url === undefined ? photo : `[${photo}](${url})`;
  };
  const [old, now] = [toCorrections([before.difficulty]), toCorrections([after.difficulty])];

  const playersOf = new Map<string, Set<string>>();
  const cardOf = new Map<string, EngineCard>();
  const askedOf = new Map<string, Asked>();
  for (const { card, asked, player } of counted) {
    askedOf.set(JSON.stringify(asked), asked);
    if (asked.subject !== 'species') continue;
    playersOf.set(card.photo, (playersOf.get(card.photo) ?? new Set()).add(player));
    cardOf.set(card.photo, card);
  }
  const photos = [...cardOf]
    .filter(([photo]) => (playersOf.get(photo)?.size ?? 0) >= fewestPlayersForPart)
    .map(([photo, card]) => {
      const was = rateDifficulty(card, naming, old).value;
      const is = rateDifficulty(card, naming, now).value;
      return { photo, was, is, change: Math.abs(is - was) };
    })
    .sort((a, b) => b.change - a.change)
    .slice(0, mostPhotos);

  const pairs = [
    ...after.lookAlikes.added.map((pair) => ({
      pair,
      change: 'are mixed up, so they are offered',
    })),
    ...after.lookAlikes.removed.map((pair) => ({
      pair,
      change: 'are told apart, so they are no longer offered',
    })),
  ];

  const sections = [
    [
      `- Players: ${String(received)}, of whom ${String(after.players)} have answered enough to count`,
      `- Answers that count, because the photo was new to the player: ${String(after.answers)}`,
      `- Photos taken out of the game: ${String(doubts.length)}`,
    ].join('\n'),
    '## Photos taken out because of doubts about the bird',
    doubts.length === 0
      ? 'None. No photo makes the stronger players agree on another bird.'
      : [
          'Most of the stronger players named another bird. These photos stay out of the game until more people agree on their label.',
          formatTable(
            ['Photo', 'Label', 'Strong players say', 'How many'],
            doubts.map(({ photo, label, pickedInstead, picked, asked }): Row => [
              link(photo),
              nameOf(label),
              nameOf(pickedInstead),
              `${String(picked)} of ${String(asked)}`,
            ]),
          ),
        ].join('\n\n'),
    '## Photos that changed most',
    'In steps. One step harder halves the odds of knowing the bird, and 0 is the average photo.',
    formatTable(
      ['Photo', 'Before', 'Now', 'Players'],
      photos.map(({ photo, was, is }): Row => [
        link(photo),
        steps(was),
        steps(is),
        playersOf.get(photo)?.size ?? 0,
      ]),
    ),
    '## Wrong answers to choose from',
    pairs.length === 0
      ? 'The lists of look-alikes stay as they are.'
      : pairs
          .map(({ pair: [a, b], change }) => `- ${nameOf(a)} and ${nameOf(b)} ${change} together`)
          .join('\n'),
    '## Ways of asking',
    formatTable(
      ['Asked about', 'How', 'Before', 'Now'],
      [...askedOf.values()]
        .sort((a, b) => a.subject.localeCompare(b.subject) || a.way.localeCompare(b.way))
        .map((asked): Row => [
          asked.subject,
          asked.way,
          steps(rateQuestion(asked, old).value),
          steps(rateQuestion(asked, now).value),
        ]),
    ),
  ];
  return sections.join('\n\n');
}
