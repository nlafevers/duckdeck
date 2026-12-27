import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { fillInDatabase, findDatabase } from './config';

const id = '0b8e5d3a-6f0c-4c43-9d7e-5f1a2b3c4d5e';

describe('publishing the results service', () => {
  it('finds the database among others, also after a notice', () => {
    const listed = `A new version is available.\n${JSON.stringify([
      { uuid: '7c2d6c9e-0a1b-4c3d-8e5f-6a7b8c9d0e1f', name: 'duckdeck-test' },
      { uuid: id, name: 'duckdeck-accounts', created_at: '2026-12-27' },
    ])}`;
    expect(findDatabase(listed)).toBe(id);
    expect(findDatabase('[]')).toBeNull();
  });

  it('adds the ID to the configuration, but not to the one for tests', async () => {
    const config = await readFile('service/wrangler.jsonc', 'utf8');
    const filled = fillInDatabase(config, id);
    expect(filled.match(/"database_id"/g)).toHaveLength(1);
    expect(filled).toMatch(
      new RegExp(`"database_name": "duckdeck-accounts",\\s*"database_id": "${id}"`),
    );
    expect(() => fillInDatabase('{}', id)).toThrow('no such database');
  });
});
