import { z } from 'zod';

const databaseName = 'duckdeck-accounts';

const databaseListSchema = z.array(z.object({ uuid: z.uuid(), name: z.string() }));

/** The ID of the service's database, from the output of `wrangler d1 list --json`. */
export function findDatabase(listed: string): string | null {
  // Wrangler can print notices before the list.
  const databases = databaseListSchema.parse(JSON.parse(listed.slice(listed.indexOf('['))));
  return databases.find(({ name }) => name === databaseName)?.uuid ?? null;
}

/**
 * The configuration with the ID of the database, which is not in the repository, because it exists
 * only once somebody has published the service.
 */
export function fillInDatabase(config: string, id: string): string {
  const name = `"database_name": "${databaseName}",`;
  if (config.split(name).length !== 2) throw new Error('The configuration has no such database');
  return config.replace(name, `${name} "database_id": "${id}",`);
}

export { databaseName };
