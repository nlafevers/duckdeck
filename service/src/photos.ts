import ducks from '../../content/taxa/ducks-and-coots.json';
import geese from '../../content/taxa/geese-and-brant.json';
import loons from '../../content/taxa/loons-grebes-and-cormorants.json';
import marshBirds from '../../content/taxa/marsh-birds.json';
import swans from '../../content/taxa/swans-and-cranes.json';
import { privacyVersion } from '../../src/account/protocol';
import { judgeObservation, observationFields } from '../../src/sharing/judge';
import { shareSchema, type Verdict } from '../../src/sharing/protocol';
import { toMonth, type AccountRow } from './accounts';
import type { Env } from './env';
import { ServiceProblem } from './problem';

/* Photos that players share (D-105). */

/** Every bird in DuckDeck. A test checks that no file is missing here. */
export const sharedTaxa = [ducks, geese, loons, marshBirds, swans].flat();

/** Null when iNaturalist cannot be reached. */
async function loadObservation(observation: number): Promise<unknown> {
  const params = new URLSearchParams({ id: String(observation), fields: observationFields });
  try {
    const response = await fetch(
      `https://api.inaturalist.org/v2/observations?${params.toString()}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/**
 * Checks an observation, and puts it on the list when its photos can be used. The list does not say
 * who shared it.
 */
export async function sharePhoto(env: Env, account: AccountRow, body: unknown): Promise<Verdict> {
  if (account.agreed < privacyVersion) throw new ServiceProblem('agreement');
  const { observation } = shareSchema.parse(body);
  const { success } = await env.SHARE_LIMIT.limit({ key: account.id });
  if (!success) throw new ServiceProblem('busy');

  const answer = await loadObservation(observation);
  if (answer === null) return { result: 'unreachable' };
  const verdict = judgeObservation(answer, sharedTaxa);
  if (verdict.result === 'shared') {
    await env.DB.prepare(
      'INSERT OR IGNORE INTO shared_photos (observation, taxon, month) VALUES (?, ?, ?)',
    )
      .bind(observation, verdict.taxon, toMonth(new Date()))
      .run();
  }
  return verdict;
}
