import { useEffect, useState } from 'react';
import type { Taxon } from '../content/schema';
import type { RoundMode } from '../game/attempt';
import type { ComparisonOptions } from './find-comparison';
import type { DeckPhoto } from '../game/deck';
import { sumPoints, type AnsweredQuestion, type Question } from '../game/question';
import { formatPoints } from '../game/describe-points';
import { QuestionView } from './QuestionView';

interface RoundScreenProps {
  mode: RoundMode;
  questions: readonly Question[];
  /** Every bird in the collection, to judge typed names. */
  names: readonly Taxon[];
  /** What the player already did in this round, when they go on with it. */
  earlier?: { cards: number; points: number };
  /** Right answers in a row for a species, including the latest answer. Zero to not show them. */
  streakOf: (taxon: Taxon) => number;
  /** Finds a photo of a bird that the player took the one in question for. */
  findPhoto: (taxonId: string, options: Omit<ComparisonOptions, 'seen'>) => DeckPhoto | null;
  /** Called for every answer, as soon as it is given. */
  onAnswer: (answered: AnsweredQuestion, responseMs: number) => void;
  onFinish: (answers: AnsweredQuestion[]) => void;
  onQuit: () => void;
}

export function RoundScreen({
  mode,
  questions,
  names,
  earlier = { cards: 0, points: 0 },
  streakOf,
  findPhoto,
  onAnswer,
  onFinish,
  onQuit,
}: RoundScreenProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<AnsweredQuestion[]>([]);
  const question = questions[index];
  const nextImageUrl = questions[index + 1]?.source.photo.imageUrl;

  // Fetch the next photo while the player looks at this one.
  useEffect(() => {
    if (nextImageUrl) new Image().src = nextImageUrl;
  }, [nextImageUrl]);

  if (!question) return null;
  const isLast = index === questions.length - 1;
  const points = sumPoints([earlier, ...answers.flatMap(({ parts }) => parts)]);

  return (
    <main className="screen round">
      <div className="round__bar">
        <p>
          Card {earlier.cards + index + 1} of {earlier.cards + questions.length}
        </p>
        <p>Points: {formatPoints(points)}</p>
        <button type="button" className="button button--quiet" onClick={onQuit}>
          {mode === 'learning' ? 'End round' : 'End challenge'}
        </button>
      </div>
      <QuestionView
        key={question.card.id}
        question={question}
        names={names}
        isLast={isLast}
        streak={streakOf(question.taxon)}
        findComparison={
          mode === 'learning'
            ? ({ card }, chosen) =>
                findPhoto(chosen, {
                  like: card.tags,
                  upcoming: new Set(questions.slice(index + 1).map((next) => next.card.photo)),
                })
            : null
        }
        onAnswer={(answered, responseMs) => {
          setAnswers([...answers, answered]);
          onAnswer(answered, responseMs);
        }}
        onNext={() => {
          if (isLast) onFinish(answers);
          else setIndex(index + 1);
        }}
      />
    </main>
  );
}
