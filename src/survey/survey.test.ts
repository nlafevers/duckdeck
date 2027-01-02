import { describe, expect, it } from 'vitest';
import { makeDeck, makePlayableManifest } from '../content/fixtures';
import type { PackManifest } from '../content/schema';
import { createPlayer, replayAnswers } from '../engine/player';
import { attemptSchema, createSurveyAttempts, toAnswer } from '../game/attempt';
import { listEngineCards } from '../game/deck';
import { seededRandom } from '../game/random';
import {
  compareReport,
  defaultSurvey,
  drawList,
  fileReport,
  isSurveyable,
  listCountKinds,
  listSurveyPhotos,
  planSurvey,
  type SurveySettings,
} from './survey';
import { createSavedSurvey } from './survey-log';
import { sumCounts } from './survey-score';

/** Every photo shows one drake, except for one of each species, which shows 3 drakes and 2 hens. */
function makeManifest(): PackManifest {
  const manifest = makePlayableManifest();
  const flocks = new Set(manifest.photos.filter((_, index) => index % 3 === 0).map(({ id }) => id));
  return {
    ...manifest,
    photos: manifest.photos.map((photo) =>
      flocks.has(photo.id) ? { ...photo, tags: { ...photo.tags, sex: 'mixed' } } : photo,
    ),
    cards: manifest.cards.map((card) =>
      flocks.has(card.photo) ? { ...card, birds: 5, drakes: 3 } : { ...card, birds: 1 },
    ),
  };
}

const manifest = makeManifest();
const deck = makeDeck(manifest);

function plan(settings: Partial<SurveySettings> = {}, seed = 1, from = deck) {
  return planSurvey(
    from,
    { ...defaultSurvey, ...settings },
    { player: createPlayer(), random: seededRandom(seed) },
  );
}

describe('the photos of a survey', () => {
  it('only shows photos whose birds have been counted', () => {
    const uncounted = makeDeck(makePlayableManifest());
    expect(listSurveyPhotos(uncounted, defaultSurvey)).toEqual([]);
    expect(isSurveyable([])).toBe(false);
    expect(plan({}, 1, uncounted).photos).toEqual([]);
    expect(isSurveyable(listSurveyPhotos(deck, defaultSurvey))).toBe(true);
  });

  it('counts drakes and hens apart only where they look different', () => {
    expect(listCountKinds({ group: 'dabbler' }, { sexes: true })).toEqual(['drakes', 'hens']);
    expect(listCountKinds({ group: 'dabbler' }, { sexes: false })).toEqual(['birds']);
    expect(listCountKinds({ group: 'goose' }, { sexes: true })).toEqual(['birds']);
    const photos = listSurveyPhotos(deck, { sexes: true });
    const countsOf = (taxon: string) =>
      new Set(photos.filter((p) => p.taxon.id === taxon).map((p) => JSON.stringify(p.counts)));
    expect(countsOf('mallard')).toEqual(
      new Set(['{"drakes":3,"hens":2}', '{"drakes":1,"hens":0}']),
    );
    expect(countsOf('american-coot')).toEqual(new Set(['{"birds":5}', '{"birds":1}']));
  });

  it('leaves out ducks of unknown sex when the player counts drakes and hens', () => {
    const { photos, ...others } = manifest;
    const unknown = photos.map((photo) =>
      photo.tags.sex === 'male'
        ? { ...photo, tags: { ...photo.tags, sex: 'unknown' } as const }
        : photo,
    );
    const unsure = makeDeck({ ...others, photos: unknown });
    const groups = (sexes: boolean) =>
      listSurveyPhotos(unsure, { sexes }).filter(({ taxon }) => taxon.id === 'mallard');
    expect(new Set(groups(false).map(({ card }) => card.photo)).size).toBe(3);
    expect(new Set(groups(true).map(({ card }) => card.photo)).size).toBe(1);
  });

  it('never shows a photo twice, and is as long as the player chose while there are enough', () => {
    for (const length of [5, 10, 20] as const) {
      const { photos } = plan({ length });
      expect(photos).toHaveLength(Math.min(length, 18));
      expect(new Set(photos.map(({ card }) => card.photo)).size).toBe(photos.length);
    }
  });

  it('brings species back, shows flocks, and shows common birds more often', () => {
    const shown = new Map<string, number>();
    let species = 0;
    let flocks = 0;
    const surveys = 200;
    for (let seed = 1; seed <= surveys; seed++) {
      const { photos } = plan({ length: 5 }, seed);
      species += new Set(photos.map(({ taxon }) => taxon.id)).size;
      flocks += photos.filter(({ counts }) => sumCounts(counts) > 1).length;
      for (const { taxon } of photos) shown.set(taxon.id, (shown.get(taxon.id) ?? 0) + 1);
    }
    expect(species / surveys).toBeGreaterThan(2);
    expect(species / surveys).toBeLessThan(4);
    expect(flocks / surveys).toBeGreaterThan(1);
    expect(flocks / surveys).toBeLessThan(3);
    expect(shown.get('mallard')).toBeGreaterThan(2 * (shown.get('ruddy-duck') ?? 0));
  });

  it('prefers photos that the player has not seen lately', () => {
    const { photos } = plan({ length: 5 });
    const player = createPlayer();
    for (const { card } of photos) {
      player.photos.set(card.photo, {
        practicedAt: 1,
        strength: { value: 1, variance: 1 },
        halfLife: { value: 1, variance: 1 },
      } as never);
    }
    const next = planSurvey(
      deck,
      { ...defaultSurvey, length: 5 },
      { player, random: seededRandom(1) },
    );
    const seen = new Set(photos.map(({ card }) => card.photo));
    const again = next.photos.filter(({ card }) => seen.has(card.photo));
    expect(again.length).toBeLessThan(5);
  });
});

describe('the list of a report', () => {
  it('holds every species that was there, and others besides', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { photos } = plan({ length: 5 }, seed);
      const list = drawList(photos, deck, seededRandom(seed)).map(({ id }) => id);
      expect(new Set(list).size).toBe(list.length);
      expect(list).toHaveLength(6);
      for (const { taxon } of photos) expect(list).toContain(taxon.id);
    }
  });
});

describe('a report', () => {
  const survey = plan({ length: 5, sexes: true });
  const list = drawList(survey.photos, deck, seededRandom(1));
  const right = compareReport(survey.photos, []).map(({ taxon, seen }) => ({
    taxon,
    counts: seen,
  }));

  it('earns the full value when it is right', () => {
    const filed = fileReport(survey, survey.photos, list, right);
    expect(filed.score).toBe(filed.value);
    expect(filed.value).toBeGreaterThan(5);
    expect(filed.lines.map(({ seen }) => seen)).toEqual(filed.lines.map((line) => line.reported));
  });

  it('only covers the photos that the player saw', () => {
    const seen = survey.photos.slice(0, 2);
    const filed = fileReport(survey, seen, list, []);
    expect(filed.score).toBe(0);
    expect(filed.value).toBeLessThan(fileReport(survey, survey.photos, list, []).value / 2 + 0.2);
    expect(filed.lines).toHaveLength(new Set(seen.map(({ taxon }) => taxon.id)).size);
  });

  it('shows species that were not there, but leaves out the ones without a number', () => {
    const swan = { id: 'mute-swan', commonName: 'Mute Swan' };
    const none = { id: 'snow-goose', commonName: 'Snow Goose' };
    const { lines, score, value } = fileReport(survey, survey.photos, list, [
      ...right,
      { taxon: swan, counts: { birds: 2 } },
      { taxon: none, counts: { birds: 0 } },
    ]);
    expect(lines).toContainEqual({ taxon: swan, seen: {}, reported: { birds: 2 } });
    expect(lines.map(({ taxon }) => taxon.id)).not.toContain('snow-goose');
    expect(score).toBeLessThan(value);
  });

  it('is saved with every photo as an answer, and sends missed species to review', () => {
    const [missed, ...others] = right;
    const filed = fileReport(survey, survey.photos, list, others);
    const player = crypto.randomUUID();
    const now = new Date('2026-12-26T12:00:00Z');
    const responseMs = survey.photos.map((_, index) => index * 1000 + 0.4);
    const attempts = createSurveyAttempts(filed, { player, answeredAt: now, responseMs });
    expect(attempts).toHaveLength(survey.photos.length);
    for (const [index, attempt] of attempts.entries()) {
      expect(attemptSchema.parse(attempt)).toEqual(attempt);
      const isMissed = attempt.taxon === missed?.taxon.id;
      expect(attempt).toMatchObject({
        mode: 'survey-challenge',
        round: survey.id,
        responseMs: index * 1000,
        parts: [{ subject: 'species', given: isMissed ? null : attempt.taxon, points: 0 }],
      });
    }

    const taxa = new Map(manifest.taxa.map((taxon) => [taxon.id, taxon]));
    const learned = replayAnswers(
      attempts.map((attempt) => toAnswer(attempt, taxa)),
      listEngineCards([manifest]),
    );
    expect([...learned.toReview]).toEqual([missed?.taxon.id]);
    expect(learned.photos.size).toBe(survey.photos.length);
    expect(learned.answers).toBe(0);

    expect(createSavedSurvey(filed, { player, startedAt: now, reportedAt: now })).toMatchObject({
      id: survey.id,
      length: 5,
      sexes: true,
      shown: 5,
      score: filed.score,
      species: filed.lines.map(({ taxon, seen, reported }) => ({
        taxon: taxon.id,
        seen,
        reported,
      })),
    });
  });
});
