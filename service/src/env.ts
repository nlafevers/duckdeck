import type { D1Database, RateLimit } from '@cloudflare/workers-types';

/** What Cloudflare gives the service (see wrangler.jsonc). */
export interface Env {
  DB: D1Database;
  /** The site that the app comes from. Passkeys belong to it. */
  APP_ORIGIN: string;
  SIGN_IN_LIMIT: Pick<RateLimit, 'limit'>;
  ACCOUNT_LIMIT: Pick<RateLimit, 'limit'>;
  DAILY_LIMIT: Pick<RateLimit, 'limit'>;
  SHARE_LIMIT: Pick<RateLimit, 'limit'>;
}
