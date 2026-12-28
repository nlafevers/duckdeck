import { describe, expect, it } from 'vitest';
import { makeCuratedPhoto, makeTaxon } from '../../src/content/fixtures';
import type { CuratedPhoto, Curation } from '../../src/content/schema';
import { listReleased } from '../../src/content/curation';
import { noCorrections } from '../../src/engine/difficulty';
import { makeAnswer, makeEngineCard } from '../../src/engine/fixtures';
import { countAnswers, type PlayerAnswers } from '../../src/engine/shared-answers';
import {
  countReviews,
  describeReviews,
  describeSettled,
  releaseConfirmed,
  settleNew,
  type PlayerReview,
} from './reviews';

const today = '2027-02-01';
const mallard = makeTaxon('mallard', { commonName: 'Mallard' });
const gadwall = makeTaxon('gadwall', { commonName: 'Gadwall' });
const taxa = [mallard, gadwall];

const practiced = Array.from({ length: 30 }, (_, index) =>
  makeEngineCard(`practiced-${String(index)}`, { taxon: mallard }),
);
const uncertainCard = makeEngineCard('uncertain', { taxon: mallard });
const cards = new Map([...practiced, uncertainCard].map((card) => [card.id, card]));

/** Players who know birds well, as 30 right answers show. */
const players = Array.from({ length: 8 }, (_, index): PlayerAnswers => {
  return {
    player: String(index),
    level: 'expert',
    answers: practiced.map((card, answeredAt) => makeAnswer(card, { answeredAt })),
  };
});

function curate(changes: Partial<CuratedPhoto> = {}): Curation[] {
  const { tags } = makeCuratedPhoto(1);
  const uncertain = makeCuratedPhoto(1, {
    id: 'uncertain',
    heldBack: true,
    labelStatus: 'unverified',
    identifications: { agreeing: 2, disagreeing: 0, checked: '2026-12-28' },
    tags: { ...tags, sex: 'unknown', plumage: 'unknown' },
    ...changes,
  });
  return [
    { taxon: 'mallard', photos: [uncertain] },
    { taxon: 'gadwall', photos: [makeCuratedPhoto(2)] },
  ];
}

/** The first players all say the same. */
function say(count: number, parts: Partial<PlayerReview> = {}): PlayerReview[] {
  return players.slice(0, count).map(({ player }) => ({
    player,
    photo: 'uncertain',
    species: 'mallard',
    ...parts,
  }));
}

function count(reviews: PlayerReview[], curations = curate()) {
  return countReviews(reviews, players, { curations, taxa, cards }, noCorrections);
}

describe('uncertain photos that players name', () => {
  it('join the packs as new when players confirm the label', () => {
    const verdicts = count(say(6));
    expect(verdicts).toMatchObject([{ photo: 'uncertain', answer: 'mallard', agreeing: 6 }]);
    const updated = releaseConfirmed(curate(), verdicts, today);
    const [photo] = listReleased(updated)[0]?.photos ?? [];
    expect(photo).toMatchObject({
      id: 'uncertain',
      labelStatus: 'agreed',
      isNew: true,
      review: { agreeing: 6, voted: 6, found: today },
    });
    expect(updated[1]).toEqual(curate()[1]);
    expect(describeReviews(verdicts, curate(), taxa)).toContain('6 of 6 players confirm Mallard');
  });

  it('get the tags that players agree on', () => {
    const read = (reviews: PlayerReview[]) =>
      releaseConfirmed(curate(), count(reviews), today)[0]?.photos[0]?.tags;
    expect(read(say(8, { sex: 'drake', eclipse: 'yes' }))).toMatchObject({
      sex: 'male',
      plumage: 'eclipse',
    });
    // A hen is never in eclipse plumage, whatever players say.
    expect(read(say(8, { sex: 'hen', eclipse: 'no' }))).toMatchObject({
      sex: 'female',
      plumage: 'unknown',
    });
    const split = say(8).map((review, index) => {
      return { ...review, sex: index % 2 === 0 ? ('hen' as const) : ('drake' as const) };
    });
    expect(read(split)).toMatchObject({ sex: 'unknown', plumage: 'unknown' });
  });

  it('stay out when players name another bird, and keep their label', () => {
    const verdicts = count(say(8, { species: 'gadwall' }));
    expect(verdicts).toMatchObject([{ answer: 'gadwall', label: 'mallard' }]);
    expect(releaseConfirmed(curate(), verdicts, today)).toEqual(curate());
    expect(describeReviews(verdicts, curate(), taxa)).toContain('say Gadwall instead of Mallard');
  });

  it('stay out when somebody on iNaturalist disagrees', () => {
    const disputed = curate({
      identifications: { agreeing: 2, disagreeing: 1, checked: '2026-12-28' },
    });
    const verdicts = count(say(8), disputed);
    expect(releaseConfirmed(disputed, verdicts, today)).toEqual(disputed);
  });

  it('wait for five players whose skill is known', () => {
    expect(count(say(4))).toEqual([]);
    const strangers = say(8).map((review) => ({ ...review, player: `new-${review.player}` }));
    expect(count(strangers)).toEqual([]);
    expect(count(say(8, { species: null }))).toEqual([]);
    expect(describeReviews([], curate(), taxa)).toContain('None.');
  });

  it('are only those that wait for a name', () => {
    expect(count(say(8), curate({ labelStatus: 'agreed' }))).toEqual([]);
  });

  it('can come back after players doubted them, and keep the doubt', () => {
    const doubt = {
      pickedInstead: 'gadwall',
      picked: 6,
      asked: 8,
      agreeing: 2,
      found: '2027-01-01',
    };
    const doubted = curate({ labelStatus: 'agreed', doubt });
    expect(count(say(8), doubted)).toMatchObject([{ answer: 'mallard' }]);
    // The doubt stays, so that the same answers do not take the photo out again.
    const updated = releaseConfirmed(doubted, count(say(8), doubted), today);
    expect(updated[0]?.photos[0]).toMatchObject({ doubt, isNew: true });
  });
});

describe('new photos', () => {
  const released = releaseConfirmed(curate(), count(say(6)), today);
  /** The first players answer the photo in learning mode. */
  const play = (playerCount: number) =>
    countAnswers(
      players.slice(0, playerCount).map((player) => ({
        ...player,
        answers: [...player.answers, makeAnswer(uncertainCard, { answeredAt: 100 })],
      })),
      cards,
    );

  it('lose the mark after five players', () => {
    expect(settleNew(released, play(4))).toEqual(released);
    const settled = settleNew(released, play(5));
    expect(settled[0]?.photos[0]).not.toHaveProperty('isNew');
    expect(describeSettled(released, settled)).toContain('0 photos are marked as new. 1 lost');
  });
});
