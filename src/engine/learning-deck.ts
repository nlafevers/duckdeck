import type { Taxon } from '../content/schema';
import {
  knownSubjects,
  rateDifficulty,
  type Asked,
  type Corrections,
  type EngineCard,
  type SpeciesWay,
} from './difficulty';

/** A part of a question that could be asked, and how hard it is. */
export interface PossiblePart {
  asked: Asked;
  /** How many answers there are to choose from, or 0 when the player types. */
  choiceCount: number;
  /** In steps. */
  difficulty: number;
}

export interface LearningCard {
  card: EngineCard;
  /** Every way to ask for the species. */
  species: PossiblePart[];
  /** Questions about the sex, age, and eclipse plumage, as far as the tags settle them. */
  traits: PossiblePart[];
}

export interface LearningBird {
  taxon: Taxon;
  /** How often the bird is drawn (D-028). */
  weight: number;
  /** How hard it is to name on an average card, from choices of the same group. */
  difficulty: number;
  cards: LearningCard[];
}

/** The birds that a player can practice, with the difficulty of everything that can be asked. */
export type LearningDeck = readonly LearningBird[];

interface Source {
  taxa: readonly { taxon: Taxon; weight: number }[];
  cards: readonly EngineCard[];
}

/** Ways to name a species in learning mode, with their number of choices. */
const ways: readonly { way: SpeciesWay; choiceCount: number }[] = [
  { way: 'unlike', choiceCount: 3 },
  { way: 'unlike', choiceCount: 4 },
  { way: 'same-group', choiceCount: 4 },
  { way: 'look-alikes', choiceCount: 6 },
  { way: 'typed', choiceCount: 0 },
];

/** Whether the deck has the wrong answers that a way of asking needs. */
function hasChoices(
  taxon: Taxon,
  { way, choiceCount }: (typeof ways)[number],
  taxa: readonly Taxon[],
): boolean {
  if (choiceCount === 0) return true;
  const others = taxa.filter(({ id }) => id !== taxon.id);
  const lookAlikes = others.filter(({ id }) => taxon.lookAlikes.includes(id));
  const sameGroup = others.filter(({ group }) => group === taxon.group);
  const alike = new Set([...lookAlikes, ...sameGroup]);
  const wrong = choiceCount - 1;
  if (way === 'unlike') return others.length - alike.size >= wrong;
  if (way === 'same-group') return sameGroup.length >= wrong;
  // Birds of the same group join in when there are few look-alikes.
  return lookAlikes.length > 0 && alike.size >= wrong;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const averageQuestion: Asked = { subject: 'species', way: 'same-group', timed: false };

/** Works out the difficulty of everything once, because it does not change while playing. */
export function buildLearningDeck(
  { taxa, cards }: Source,
  corrections?: Corrections,
): LearningDeck {
  const all = taxa.map(({ taxon }) => taxon);
  return taxa.flatMap(({ taxon, weight }) => {
    const own = cards.filter((card) => card.taxon.id === taxon.id);
    if (own.length === 0) return [];
    const possible = ways.filter((way) => hasChoices(taxon, way, all));
    const rate = (card: EngineCard, asked: Asked, choiceCount: number): PossiblePart => ({
      asked,
      choiceCount,
      difficulty: rateDifficulty(card, asked, corrections).value,
    });
    return {
      taxon,
      weight,
      difficulty: mean(own.map((card) => rateDifficulty(card, averageQuestion, corrections).value)),
      cards: own.map((card) => ({
        card,
        species: possible.map(({ way, choiceCount }) =>
          rate(card, { subject: 'species', way, timed: false }, choiceCount),
        ),
        traits: knownSubjects(card)
          .filter((subject) => subject !== 'species')
          .map((subject) => rate(card, { subject, way: 'both', timed: false }, 2)),
      })),
    };
  });
}
