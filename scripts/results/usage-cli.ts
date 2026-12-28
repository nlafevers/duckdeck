import { connect } from './accounts';
import { countUsage, describeUsage } from './usage';

/*
 * Prints how many accounts are in use. The workflow in .github/workflows/results.yml runs it every
 * month, before the results of all players.
 */

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN } = process.env;
if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
  console.error('Usage: npm run results:usage');
  console.error('It needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  process.exit(1);
}

const now = new Date();
const query = await connect(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN);
console.log(describeUsage(await countUsage(query, now), now));
