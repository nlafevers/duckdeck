import { shuffle, type Random } from '../game/random';
import { dailyLength, type PoolQuestion } from './protocol';

/**
 * Picks the round of a day: ten different birds, from easy to hard. Each one comes from its own
 * tenth of the pool, which has the easiest questions first.
 *
 * @param recent Photos that came up lately.
 */
export function pickDailyQuestions(
  pool: readonly PoolQuestion[],
  recent: ReadonlySet<string>,
  random: Random = Math.random,
): PoolQuestion[] {
  const picked: PoolQuestion[] = [];
  const used = new Set<string>();
  for (let index = 0; index < dailyLength; index++) {
    const tenth = pool.slice(
      Math.floor((index * pool.length) / dailyLength),
      Math.floor(((index + 1) * pool.length) / dailyLength),
    );
    const others = tenth.filter(({ taxon }) => !used.has(taxon));
    const fresh = others.filter(({ photo }) => !recent.has(photo));
    const candidates = [fresh, others, tenth].find((list) => list.length > 0) ?? [];
    // Every bird is as likely as the others, however many photos it has.
    const [bird] = shuffle([...new Set(candidates.map(({ taxon }) => taxon))], random);
    const [question] = shuffle(
      candidates.filter(({ taxon }) => taxon === bird),
      random,
    );
    if (!question) throw new Error('The pool is too small for a round');
    picked.push(question);
    used.add(question.taxon);
  }
  return picked;
}

/** The points for a round, in tenths. Answers are species, or null for "I don't know". */
export function scoreDaily(
  questions: readonly PoolQuestion[],
  answers: readonly (string | null)[],
): number {
  return questions.reduce((sum, { taxon, right, unknown }, index) => {
    const answer = answers[index] ?? null;
    if (answer === null) return sum + unknown;
    return answer === taxon ? sum + right : sum;
  }, 0);
}
