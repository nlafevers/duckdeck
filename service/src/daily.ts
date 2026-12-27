import { z } from 'zod';
import { privacyVersion } from '../../src/account/protocol';
import { addDays, isToday, mondayOf } from '../../src/daily/dates';
import { pickDailyQuestions, scoreDaily } from '../../src/daily/pick';
import {
  dailyAnswersSchema,
  dailyRoundSchema,
  poolQuestionSchema,
  type DailyRound,
  type PoolQuestion,
} from '../../src/daily/protocol';
import type { AccountRow } from './accounts';
import type { Env } from './env';
import { ServiceProblem } from './problem';

/*
 * The daily challenge (D-103). The first request of a day picks its round, and the database keeps
 * it, so that everybody gets the same one, also when the site changes during the day.
 */

/** Photos that came up in the last days do not come up again. */
const daysWithoutRepeats = 30;

interface RoundRow {
  id: string;
  questions: string;
}

const questionsSchema = z.array(poolQuestionSchema);

function findRound(env: Env, date: string): Promise<RoundRow | null> {
  return env.DB.prepare('SELECT id, questions FROM rounds WHERE date = ?')
    .bind(date)
    .first<RoundRow>();
}

/** The site build prepares the questions, from the photos that the app has. */
async function loadPool({ APP_ORIGIN }: Env): Promise<PoolQuestion[]> {
  const response = await fetch(`${APP_ORIGIN}/duckdeck/daily/pool.json`);
  if (!response.ok)
    throw new Error(`The questions could not be loaded: ${String(response.status)}`);
  // Checking all of them would take too long. The ones that are picked get checked.
  return (await response.json()) as PoolQuestion[];
}

async function makeRound(env: Env, date: string): Promise<RoundRow> {
  const pool = await loadPool(env);
  const { results } = await env.DB.prepare(
    `SELECT json_extract(question.value, '$.photo') AS photo
     FROM rounds, json_each(rounds.questions) AS question WHERE date BETWEEN ? AND ?`,
  )
    .bind(addDays(date, -daysWithoutRepeats), addDays(date, daysWithoutRepeats))
    .all<{ photo: string }>();
  const recent = new Set(results.map(({ photo }) => photo));
  const questions = questionsSchema.parse(pickDailyQuestions(pool, recent));
  await env.DB.prepare('INSERT OR IGNORE INTO rounds (date, id, questions) VALUES (?, ?, ?)')
    .bind(date, crypto.randomUUID(), JSON.stringify(questions))
    .run();
  // Another player may have been faster.
  const row = await findRound(env, date);
  if (!row) throw new Error('The round was not saved');
  return row;
}

/** The round of a day, without the right answers. */
export async function readDailyRound(env: Env, date: string, now: Date): Promise<DailyRound> {
  if (!isToday(date, now)) throw new ServiceProblem('invalid');
  const { id, questions } = (await findRound(env, date)) ?? (await makeRound(env, date));
  return dailyRoundSchema.parse({ date, id, questions: JSON.parse(questions) as unknown });
}

/**
 * Adds up a player's points for the day. The service does it itself, so that nobody can send a
 * score. Only the first try counts, and sending it again changes nothing.
 */
export async function saveScore(
  env: Env,
  account: AccountRow,
  sent: unknown,
  now: Date,
): Promise<void> {
  if (account.agreed < privacyVersion) throw new ServiceProblem('agreement');
  const { date, answers } = dailyAnswersSchema.parse(sent);
  const round = isToday(date, now) ? await findRound(env, date) : null;
  if (!round || account.name === null) throw new ServiceProblem('invalid');
  const points = scoreDaily(questionsSchema.parse(JSON.parse(round.questions)), answers);

  // Everything or nothing. Sums that are added up again stay right when a score arrives twice.
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO scores (account, date, points) VALUES (?, ?, ?)').bind(
      account.id,
      date,
      points,
    ),
    ...listPeriods(date).map(({ period, starts, ends }) =>
      env.DB.prepare(
        `INSERT OR REPLACE INTO totals (account, period, starts, points)
         SELECT account, ?, ?, SUM(points) FROM scores
         WHERE account = ? AND date BETWEEN ? AND ? GROUP BY account`,
      ).bind(period, starts, account.id, starts, ends),
    ),
  ]);
}

export interface Period {
  period: 'week' | 'month';
  /** The first and the last day. */
  starts: string;
  ends: string;
}

/** The week and the month that a day belongs to. */
export function listPeriods(date: string): [Period, Period] {
  const monday = mondayOf(date);
  const month = date.slice(0, 7);
  return [
    { period: 'week', starts: monday, ends: addDays(monday, 6) },
    { period: 'month', starts: `${month}-01`, ends: `${month}-31` },
  ];
}
