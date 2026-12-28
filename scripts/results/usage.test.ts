// @vitest-environment node
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { privacyVersion } from '../../src/account/protocol';
import type { Query } from './accounts';
import { countUsage, describeUsage } from './usage';

const migrations = path.join(import.meta.dirname, '../../service/migrations');

describe('countUsage', () => {
  let database: DatabaseSync;
  const query: Query = (sql, parameters) =>
    Promise.resolve(database.prepare(sql).all(...parameters));

  /** Adds accounts that were last used in a month. */
  function addAccounts(count: number, usedMonth: string, agreed = privacyVersion) {
    const insert = database.prepare(
      `INSERT INTO accounts (id, recovery_hash, agreed, profile, created_month, used_month)
       VALUES (?, ?, ?, '{}', '2026-01', ?)`,
    );
    for (let index = 0; index < count; index += 1) {
      const id = `${usedMonth}-${String(agreed)}-${String(index)}`;
      insert.run(id, id, agreed, usedMonth);
    }
  }

  beforeEach(async () => {
    database = new DatabaseSync(':memory:');
    for (const file of (await readdir(migrations)).sort()) {
      database.exec(await readFile(path.join(migrations, file), 'utf8'));
    }
  });

  it('counts the accounts of this month, and those since last month, across a new year', async () => {
    addAccounts(2, '2027-01');
    addAccounts(3, '2026-12');
    addAccounts(4, '2026-11');
    const usage = await countUsage(query, new Date('2027-01-01T10:23:00Z'));
    expect(usage).toEqual({ thisMonth: 2, sinceLastMonth: 5 });
  });

  it('leaves out players who have not agreed to the current privacy note', async () => {
    addAccounts(1, '2027-03');
    addAccounts(6, '2027-03', privacyVersion - 1);
    const usage = await countUsage(query, new Date('2027-03-31T23:00:00Z'));
    expect(usage).toEqual({ thisMonth: 1, sinceLastMonth: 1 });
  });
});

describe('describeUsage', () => {
  it('gives a number only from five accounts on', () => {
    const now = new Date('2027-01-01T10:23:00Z');
    expect(describeUsage({ thisMonth: 4, sinceLastMonth: 5 }, now)).toBe(
      '- Accounts used since January 1: fewer than 5\n- Accounts used since December 1: 5',
    );
  });
});
