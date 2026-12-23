import { beforeAll, describe, expect, it } from 'vitest';
import type { DifficultyRecords } from '../../src/content/schema';
import type { Answer } from '../../src/engine/answer';
import { toCorrections, toRecords } from '../../src/engine/corrections';
import { noCorrections } from '../../src/engine/difficulty';
import { day } from '../../src/engine/fixtures';
import { makeCommunity, photoError, type Community } from '../../src/engine/scenarios';
import type { SimulatedPlayer } from '../../src/engine/simulation';
import { makeAttempt } from '../../src/content/fixtures';
import { writeAnswerFile } from '../../src/game/answer-file';
import type { Attempt } from '../../src/game/attempt';
import { createTesterCode } from '../../src/game/tester-code';
import { fitAnswerFiles, formatFitReport, sortFiles, type ReceivedFile } from './fit';

/** The answer as the app would have saved it. */
function toAttempt({ card: id, mode, answeredAt, parts }: Answer, { cards }: Community): Attempt {
  const card = cards.get(id);
  if (!card) throw new Error('Every answer belongs to a card');
  return makeAttempt({
    mode: mode === 'learning' ? 'learning' : 'id-challenge',
    card: id,
    photo: card.photo,
    taxon: card.taxon.id,
    parts: parts.map(({ asked: { subject, way }, choices, given, right }) => ({
      subject,
      way,
      choices: [...choices],
      expected: subject === 'species' ? card.taxon.id : right ? (given ?? '') : 'the-other-one',
      given,
      points: 0,
    })),
    answeredAt: new Date(answeredAt).toISOString(),
  });
}

let community: Community;
let codes: string[];
let files: ReceivedFile[];

/** What a simulated tester sends in. */
function send(player: SimulatedPlayer, tester: string, answers = player.answers): ReceivedFile {
  const attempts = answers.map((answer) => toAttempt(answer, community));
  return {
    name: `${tester}.txt`,
    text: writeAnswerFile(attempts, { tester, startingLevel: 'average' }),
  };
}

function fit(received: readonly ReceivedFile[], invited: readonly string[] = codes) {
  const taxa = new Map(community.world.taxa.map(({ taxon }) => [taxon.id, taxon]));
  return fitAnswerFiles(sortFiles(received, new Set(invited)).files, community.cards, taxa);
}

beforeAll(() => {
  community = makeCommunity({ seed: 77, players: 40, rounds: 10 });
  codes = community.players.map(createTesterCode);
  files = community.players.map((player, index) => send(player, codes[index] ?? ''));
});

describe('fitting testers’ files', () => {
  it('brings the difficulty of photos closer to the true ones, also through the pack', () => {
    const before = photoError(community, noCorrections);
    // Packs carry the result as JSON.
    const stored = JSON.stringify(toRecords(fit(files).corrections));
    const corrections = toCorrections([JSON.parse(stored) as DifficultyRecords]);
    expect(photoError(community, corrections)).toBeLessThan(0.75 * before);
  });

  it('gets closer with more testers', () => {
    const error = (count: number) => photoError(community, fit(files.slice(0, count)).corrections);
    expect(error(40)).toBeLessThan(error(8));
  });

  it('counts answers once that are in several files', () => {
    const { counted, received } = fit(files);
    // Testers send everything every time, so an earlier file holds the first part of a later one.
    const earlier = files.slice(0, 5).map(({ name, text }) => {
      const file = JSON.parse(text) as { attempts: unknown[] };
      return { name, text: JSON.stringify({ ...file, attempts: file.attempts.slice(0, 50) }) };
    });
    const again = fit([...earlier, ...files]);
    expect(again.received).toBe(received);
    expect(again.counted).toHaveLength(counted.length);
  });

  it('does not count a photo twice when a tester starts over with the same code', () => {
    const [player] = community.players;
    if (!player) throw new Error('There are players');
    const [own = '', other = ''] = codes;
    // After clearing the browser's data, the tester plays the same photos a year later.
    const later = player.answers.map((answer) => ({
      ...answer,
      answeredAt: answer.answeredAt + 365 * day,
    }));
    const once = fit([send(player, own)]).counted.length;
    expect(once).toBeGreaterThan(30);
    expect(fit([send(player, own), send(player, own, later)]).counted.length).toBe(once);
    // With another code, the same person would count as a new player.
    expect(fit([send(player, own), send(player, other, later)]).counted.length).toBe(2 * once);
  });

  it('leaves out files from people without a code, and files that are damaged', () => {
    const [file] = files;
    if (!file) throw new Error('There are files');
    const { files: read, refused } = sortFiles(
      [
        file,
        { name: 'photo.txt', text: 'hello' },
        { name: 'cut.txt', text: file.text.slice(0, 900) },
      ],
      new Set(codes.slice(1)),
    );
    expect(read).toEqual([]);
    expect(refused.map(({ name }) => name)).toEqual([file.name, 'photo.txt', 'cut.txt']);
  });

  it('reports what changed', () => {
    const report = formatFitReport(fit(files), [{ name: 'x.txt', reason: 'damaged' }], new Map());
    expect(report).toContain('- Testers: 40, of whom 0 have too few answers');
    expect(report).toMatch(/\| species +\| typed +\| 1\.7 +\| 2\.\d/);
    expect(report).toContain('- x.txt: damaged');
  });
});
