import { isAbout } from './answer';
import type { CountedPart } from './shared-answers';

/*
 * Finds photos that may have the wrong label (DESIGN.md §4.4). A hard photo makes players pick many
 * different birds. A wrong label makes the players who know birds best agree on another one.
 */

/** Fewer players than this who name the same other bird prove nothing. With three, good photos were doubted. */
const fewestVotes = 5;
/** More than this share of the stronger half has to agree. */
const majority = 0.5;

export interface SuspectLabel {
  photo: string;
  /** The taxon ID on the label. */
  label: string;
  /** The taxon ID that strong players pick instead. */
  pickedInstead: string;
  /** How many strong players could pick that bird, and how many did. */
  asked: number;
  picked: number;
}

/** Photos to send to label review, the clearest cases first. */
export function findSuspectLabels(answers: readonly CountedPart[]): SuspectLabel[] {
  const byPhoto = new Map<string, CountedPart[]>();
  for (const answer of answers.filter(isAbout('species'))) {
    const others = byPhoto.get(answer.card.photo);
    if (others) others.push(answer);
    else byPhoto.set(answer.card.photo, [answer]);
  }
  return [...byPhoto.values()]
    .flatMap(judgeLabel)
    .sort((a, b) => b.picked / b.asked - a.picked / a.asked);
}

function judgeLabel(answers: readonly CountedPart[]): SuspectLabel[] {
  const [first] = answers;
  if (!first) return [];
  const { photo, taxon } = first.card;
  const strongestFirst = [...answers].sort((a, b) => b.skill - a.skill);
  const strong = strongestFirst.slice(0, Math.ceil(answers.length / 2));

  const wrong = new Set(strong.flatMap(({ right, given }) => (right || !given ? [] : [given])));
  const [most] = [...wrong]
    .map((bird) => {
      // Only players who were offered this bird, or typed freely, could pick it.
      const able = strong.filter(({ choices }) => choices.length === 0 || choices.includes(bird));
      const picked = able.filter(({ given }) => given === bird).length;
      return { pickedInstead: bird, asked: able.length, picked };
    })
    .filter(({ asked, picked }) => picked >= fewestVotes && picked / asked > majority)
    .sort((a, b) => b.picked - a.picked);
  return most ? [{ photo, label: taxon.id, ...most }] : [];
}
