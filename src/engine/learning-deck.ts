import type { Taxon } from '../content/schema';
import { listTraitValues } from '../content/traits';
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
  /** Questions about the form, sex, age, and eclipse plumage, as far as the tags settle them. */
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
  /** Birds from other flyways that may be a wrong answer for the birds they resemble (D-027). */
  distantLookAlikes?: readonly Taxon[];
}

interface DeckOptions {
  corrections?: Corrections | undefined;
  /** Whether typing suggests a name once the letters fit a single bird. */
  suggestNames?: boolean;
}

interface Way {
  way: SpeciesWay;
  choiceCount: number;
}

/**
 * The ways to name a species that the deck has wrong answers for, with their number of choices.
 * Without enough unlike birds, or when a look-alike from another flyway always joins in, the easiest
 * choices are whatever birds there are, and count as birds of the same group.
 */
function listWays(taxon: Taxon, { taxa, distantLookAlikes = [] }: Source): Way[] {
  const others = taxa.map((entry) => entry.taxon).filter(({ id }) => id !== taxon.id);
  const isLookAlike = ({ id }: Taxon) => taxon.lookAlikes.includes(id);
  const sameGroup = others.filter(({ group }) => group === taxon.group).length;
  const alike = others.filter((bird) => isLookAlike(bird) || bird.group === taxon.group).length;
  /** At most one look-alike from another flyway takes the place of a wrong answer. */
  const distant = distantLookAlikes.some(isLookAlike) ? 1 : 0;
  const unlike = distant ? 0 : others.length - alike;
  const hasUnlike = unlike >= 2;
  const mixed = hasUnlike ? 0 : others.length + distant;

  const ways: (Way & { possible: boolean })[] = [
    { way: 'unlike', choiceCount: 3, possible: hasUnlike },
    { way: 'unlike', choiceCount: 4, possible: unlike >= 3 },
    { way: 'same-group', choiceCount: 3, possible: mixed >= 2 },
    { way: 'same-group', choiceCount: 4, possible: Math.max(sameGroup, mixed) >= 3 },
    {
      way: 'look-alikes',
      choiceCount: 6,
      // Birds of the same group join in when there are few look-alikes.
      possible: (distant > 0 || others.some(isLookAlike)) && alike + distant >= 5,
    },
  ];
  return ways.filter(({ possible }) => possible);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const averageQuestion: Asked = { subject: 'species', way: 'same-group' };

/** Works out the difficulty of everything once, because it does not change while playing. */
export function buildLearningDeck(
  source: Source,
  { corrections, suggestNames = false }: DeckOptions = {},
): LearningDeck {
  const { taxa, cards } = source;
  const typed: Way = { way: suggestNames ? 'typed-with-suggestions' : 'typed', choiceCount: 0 };
  return taxa.flatMap(({ taxon, weight }) => {
    const own = cards.filter((card) => card.taxon.id === taxon.id);
    if (own.length === 0) return [];
    const possible = [...listWays(taxon, source), typed];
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
          rate(card, { subject: 'species', way }, choiceCount),
        ),
        traits: knownSubjects(card)
          .filter((subject) => subject !== 'species')
          .map((subject) =>
            rate(card, { subject, way: 'both' }, listTraitValues(subject, taxon).length),
          ),
      })),
    };
  });
}
