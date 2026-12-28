import { privacyVersion } from '../../src/account/protocol';
import { reviewSchema, type Reviewed } from '../../src/review/protocol';
import type { AccountRow } from './accounts';
import type { Env } from './env';
import { ServiceProblem } from './problem';

/* What players say about photos whose bird is not certain yet (D-106). */

/** Far more than there are uncertain photos, so that one account cannot fill the database. */
export const mostReviews = 1000;

/** Keeps what the player says about a photo. Another answer to the same photo replaces the first. */
export async function saveReview(env: Env, account: AccountRow, body: unknown): Promise<void> {
  if (account.agreed < privacyVersion) throw new ServiceProblem('agreement');
  const { photo, species, sex = null, age = null, eclipse = null } = reviewSchema.parse(body);
  const { meta } = await env.DB.prepare(
    `INSERT INTO reviews (account, photo, species, sex, age, eclipse)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6
     WHERE (SELECT COUNT(*) FROM reviews WHERE account = ?1) < ${String(mostReviews)}
     ON CONFLICT (account, photo) DO UPDATE SET
       species = excluded.species, sex = excluded.sex, age = excluded.age,
       eclipse = excluded.eclipse`,
  )
    .bind(account.id, photo, species, sex, age, eclipse)
    .run();
  if (meta.changes === 0) throw new ServiceProblem('full');
}

/** The photos that the player has already answered, on any device. */
export async function listReviewed(env: Env, { id }: AccountRow): Promise<Reviewed> {
  const { results } = await env.DB.prepare('SELECT photo FROM reviews WHERE account = ?')
    .bind(id)
    .all<{ photo: string }>();
  return { photos: results.map(({ photo }) => photo) };
}
