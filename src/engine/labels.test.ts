import { describe, expect, it } from 'vitest';
import { makeTaxon } from '../content/fixtures';
import { askSpecies, makeEngineCard } from './fixtures';
import { findSuspectLabels } from './labels';
import type { CountedPart } from './shared-answers';

const card = makeEngineCard('photo', { taxon: makeTaxon('lesser-scaup') });

/** One player's answer. By default, the player typed it. */
function answer(given: string | null, skill: number, choices: string[] = []): CountedPart {
  const right = given === 'lesser-scaup';
  const asked = askSpecies(choices.length > 0 ? 'look-alikes' : 'typed');
  return { player: String(skill), card, asked, choices, given, right, skill, memory: 0 };
}

const times = (count: number, make: (index: number) => CountedPart) =>
  Array.from({ length: count }, (_, index) => make(index));

describe('findSuspectLabels', () => {
  it('flags a photo when most strong players name the same other bird', () => {
    const strong = times(6, (index) => answer(index < 5 ? 'greater-scaup' : 'lesser-scaup', 5));
    const weak = times(6, () => answer('lesser-scaup', 0));
    expect(findSuspectLabels([...weak, ...strong])).toEqual([
      {
        photo: 'photo',
        label: 'lesser-scaup',
        pickedInstead: 'greater-scaup',
        asked: 6,
        picked: 5,
      },
    ]);
  });

  it('does not flag a hard photo, where players pick different birds or do not know', () => {
    const picks = ['greater-scaup', 'redhead', 'canvasback', null, 'lesser-scaup', 'redhead'];
    expect(findSuspectLabels(times(12, (index) => answer(picks[index % 6] ?? null, 3)))).toEqual(
      [],
    );
  });

  it('does not listen to weak players', () => {
    const strong = times(6, () => answer('lesser-scaup', 5));
    const weak = times(6, () => answer('greater-scaup', 0));
    expect(findSuspectLabels([...strong, ...weak])).toEqual([]);
  });

  it('waits for enough answers', () => {
    expect(findSuspectLabels(times(8, () => answer('greater-scaup', 3)))).toEqual([]);
    expect(findSuspectLabels(times(10, () => answer('greater-scaup', 3)))).toHaveLength(1);
  });

  it('counts only players who could pick the other bird', () => {
    const offered = times(5, () => answer('greater-scaup', 5, ['lesser-scaup', 'greater-scaup']));
    const notOffered = times(5, () => answer('lesser-scaup', 5, ['lesser-scaup', 'mallard']));
    const weak = times(10, () => answer('lesser-scaup', 0));
    expect(findSuspectLabels([...offered, ...notOffered, ...weak])).toMatchObject([
      { asked: 5, picked: 5 },
    ]);
  });
});
