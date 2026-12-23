import type { Taxon } from '../../src/content/schema';
import { formatTable, type Row } from '../../src/content/table';
import {
  rateDifficulty,
  rateQuestion,
  type Asked,
  type Corrections,
  type EngineCard,
} from '../../src/engine/difficulty';
import { fitDifficulty } from '../../src/engine/fit';
import { findSuspectLabels, type SuspectLabel } from '../../src/engine/labels';
import { countAnswers, type CountedPart } from '../../src/engine/shared-answers';
import { mergeAnswerFiles, readAnswerFile, type AnswerFile } from '../../src/game/answer-file';

/*
 * Works out how hard photos and questions are from the files of beta testers (D-065). It always
 * starts from the first guesses and uses all files, so the same files give the same result.
 */

export interface ReceivedFile {
  name: string;
  text: string;
}

export interface RefusedFile {
  name: string;
  reason: string;
}

/** Sorts out the files that cannot be read, or that do not come from an invited tester. */
export function sortFiles(
  received: readonly ReceivedFile[],
  codes: ReadonlySet<string>,
): { files: AnswerFile[]; refused: RefusedFile[] } {
  const files: AnswerFile[] = [];
  const refused: RefusedFile[] = [];
  for (const { name, text } of received) {
    try {
      const file = readAnswerFile(text);
      if (codes.has(file.tester)) files.push(file);
      else refused.push({ name, reason: `the code ${file.tester} is not on the list` });
    } catch {
      refused.push({ name, reason: 'not an answer file, or damaged' });
    }
  }
  return { files, refused };
}

export interface FitResult {
  testers: number;
  /** Testers with too few answers to know their skill, whose answers do not count yet. */
  newTesters: number;
  received: number;
  counted: readonly CountedPart[];
  corrections: Corrections;
  suspects: SuspectLabel[];
}

export function fitAnswerFiles(
  files: readonly AnswerFile[],
  cards: ReadonlyMap<string, EngineCard>,
  taxa: ReadonlyMap<string, Taxon>,
): FitResult {
  const players = mergeAnswerFiles(files, taxa);
  const counted = countAnswers(players, cards);
  return {
    testers: players.length,
    newTesters: players.length - new Set(counted.map(({ player }) => player)).size,
    received: players.reduce((sum, { answers }) => sum + answers.length, 0),
    counted,
    corrections: fitDifficulty(counted),
    suspects: findSuspectLabels(counted),
  };
}

/** How many photos the report lists. */
const mostPhotos = 10;
const naming: Asked = { subject: 'species', way: 'unlike' };
/** Rounds first, so that a tiny negative number does not become "-0.0". */
const steps = (value: number) => (Math.round(value * 10) / 10 + 0).toFixed(1);

/** What changed, and which photos may have a wrong label, as Markdown. */
export function formatFitReport(
  { testers, newTesters, received, counted, corrections, suspects }: FitResult,
  refused: readonly RefusedFile[],
  photoUrls: ReadonlyMap<string, string>,
): string {
  const answersTo = new Map<string, number>();
  const cardOf = new Map<string, EngineCard>();
  const askedOf = new Map<string, Asked>();
  for (const { card, asked } of counted) {
    askedOf.set(JSON.stringify(asked), asked);
    if (asked.subject !== 'species') continue;
    answersTo.set(card.photo, (answersTo.get(card.photo) ?? 0) + 1);
    cardOf.set(card.photo, card);
  }
  const photos = [...cardOf]
    .map(([photo, card]) => {
      const before = rateDifficulty(card, naming).value;
      const after = rateDifficulty(card, naming, corrections).value;
      return { photo, before, after, change: Math.abs(after - before) };
    })
    .sort((a, b) => b.change - a.change)
    .slice(0, mostPhotos);

  const sections = [
    '# Difficulty from testers’ answers',
    [
      `- Testers: ${String(testers)}, of whom ${String(newTesters)} have too few answers to count yet`,
      `- Answers received: ${String(received)}`,
      `- Answers that count, because the photo was new to a tester whose skill is known: ${String(new Set(counted.map(({ player, card }) => `${player} ${card.photo}`)).size)}`,
    ].join('\n'),
    '## Photos that changed most, in steps',
    formatTable(
      ['Photo', 'First guess', 'Now', 'Answers'],
      photos.map(({ photo, before, after }): Row => [
        photo,
        steps(before),
        steps(after),
        answersTo.get(photo) ?? 0,
      ]),
    ),
    '## Ways of asking, in steps',
    formatTable(
      ['Asked about', 'How', 'First guess', 'Now'],
      [...askedOf.values()]
        .sort((a, b) => a.subject.localeCompare(b.subject) || a.way.localeCompare(b.way))
        .map((asked): Row => [
          asked.subject,
          asked.way,
          steps(rateQuestion(asked).value),
          steps(rateQuestion(asked, corrections).value),
        ]),
    ),
    '## Labels to check',
    suspects.length === 0
      ? 'No photo makes the stronger testers agree on another bird.'
      : formatTable(
          ['Photo', 'Label', 'Strong testers say', 'How many', 'Original'],
          suspects.map(({ photo, label, pickedInstead, picked, asked }): Row => [
            photo,
            label,
            pickedInstead,
            `${String(picked)} of ${String(asked)}`,
            photoUrls.get(photo) ?? '',
          ]),
        ),
  ];
  if (refused.length > 0) {
    sections.push(
      '## Files left out',
      refused.map(({ name, reason }) => `- ${name}: ${reason}`).join('\n'),
    );
  }
  return sections.join('\n\n');
}
