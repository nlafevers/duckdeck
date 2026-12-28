import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { makeEngineCard } from './fixtures';
import { createPlayer, type StartingLevel } from './player';
import { countVotes, labelTrust, type Question, type Vote } from './votes';

const card = makeEngineCard('photo', { taxon: makeTaxon('lesser-scaup') });
const question: Question = {
  card,
  subject: 'species',
  before: new Map([['lesser-scaup', labelTrust]]),
};

/** Votes of players who all know birds equally well. */
function votes(count: number, given: string, level: StartingLevel = 'expert', answers = 30) {
  return Array.from({ length: count }, (): Vote => {
    return { player: { ...createPlayer(level), answers }, given, votedAt: 0 };
  });
}

describe('countVotes', () => {
  it('confirms a label that five good players name', () => {
    expect(countVotes(votes(5, 'lesser-scaup'), question)).toEqual({
      answer: 'lesser-scaup',
      agreeing: 5,
      voted: 5,
      isClear: true,
    });
  });

  it('needs at least five players, however good they are', () => {
    expect(countVotes(votes(4, 'lesser-scaup'), question)?.isClear).toBe(false);
  });

  it('does not count players whose skill is not known yet', () => {
    expect(countVotes(votes(9, 'lesser-scaup', 'expert', 29), question)).toBeNull();
  });

  it('listens to good players more than to beginners', () => {
    const all = [...votes(5, 'lesser-scaup'), ...votes(5, 'greater-scaup', 'beginner')];
    expect(countVotes(all, question)).toMatchObject({ answer: 'lesser-scaup', isClear: true });
  });

  it('is not sure when good players disagree', () => {
    const all = [...votes(6, 'lesser-scaup'), ...votes(5, 'greater-scaup')];
    expect(countVotes(all, question)?.isClear).toBe(false);
  });

  it('finds that the label is wrong when players agree on another bird', () => {
    expect(countVotes(votes(9, 'greater-scaup'), question)).toMatchObject({
      answer: 'greater-scaup',
      isClear: true,
    });
  });

  it('settles a trait that nothing was known about', () => {
    const sex: Question = {
      card,
      subject: 'sex',
      before: new Map([
        ['drake', 0.5],
        ['hen', 0.5],
      ]),
    };
    expect(countVotes(votes(8, 'hen'), sex)).toMatchObject({ answer: 'hen', isClear: true });
    expect(countVotes([...votes(4, 'hen'), ...votes(4, 'drake')], sex)?.isClear).toBe(false);
  });
});
