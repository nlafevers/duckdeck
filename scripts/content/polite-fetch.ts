import { setTimeout as wait } from 'node:timers/promises';

/** Wikimedia refuses programs that do not say what they are. */
const userAgent = 'openly-licensed-photo-reader/1.0';
/** How often to ask in all when a site says that it has too many requests. */
const mostTries = 20;
/** The shortest wait in seconds. Wikimedia says 10, but answers the same again after that. */
const shortestWait = 60;

/**
 * Loads something from a site with photos. When the site is busy, it waits as long as the site
 * says, and asks again. Wikimedia does this after only a few requests.
 */
export async function politeFetch(url: string, method: 'GET' | 'HEAD' = 'GET'): Promise<Response> {
  for (let tries = 1; ; tries += 1) {
    const response = await fetch(url, { method, headers: { 'User-Agent': userAgent } });
    if (response.ok) return response;
    if (response.status !== 429 || tries === mostTries) {
      throw new Error(`${new URL(url).host} answered HTTP ${String(response.status)}`);
    }
    await response.arrayBuffer();
    const asked = Number(response.headers.get('retry-after'));
    await wait(1000 * Math.max(asked || 0, shortestWait));
  }
}
