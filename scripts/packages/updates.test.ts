import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import { heldBack } from './held-back';
import {
  describeUpdates,
  explain,
  findActions,
  findChanges,
  newestMajor,
  readNames,
  readPublished,
  readVersions,
  updatesUntil,
} from './updates';

const lockfile = (versions: Record<string, string>) =>
  readVersions({
    packages: {
      '': { name: 'duckdeck', version: '1.0.0' },
      ...Object.fromEntries(
        Object.entries(versions).map(([place, version]) => [place, { version }]),
      ),
    },
  });

describe('updatesUntil', () => {
  const now = new Date('2027-02-01T10:43:00Z');

  it('leaves out versions of the last seven days', () => {
    const until = updatesUntil(now, new Date('2027-01-02T00:00:00Z'));
    expect(until).toEqual(new Date('2027-01-25T10:43:00Z'));
  });

  it('allows what was there when the lockfile was changed later than that', () => {
    const changedAt = new Date('2027-01-30T08:00:00Z');
    expect(updatesUntil(now, changedAt)).toEqual(changedAt);
  });
});

describe('findChanges', () => {
  it('tells updates, new packages, and packages that are gone apart', () => {
    const before = lockfile({
      'node_modules/vite': '8.4.5',
      'node_modules/react': '19.3.1',
      'node_modules/old': '1.0.0',
    });
    const after = lockfile({
      'node_modules/vite': '8.4.6',
      'node_modules/react': '19.3.1',
      'node_modules/@scope/new': '2.0.0',
    });
    expect(findChanges(before, after, ['react', 'vite'])).toEqual([
      { name: '@scope/new', to: '2.0.0', direct: false },
      { name: 'old', from: '1.0.0', direct: false },
      { name: 'vite', from: '8.4.5', to: '8.4.6', direct: true },
    ]);
  });

  it('does not take the copy inside another package for the one in package.json', () => {
    const place = 'node_modules/jsdom/node_modules/vite';
    expect(
      findChanges(lockfile({ [place]: '7.0.0' }), lockfile({ [place]: '7.0.1' }), ['vite']),
    ).toEqual([{ name: 'vite', from: '7.0.0', to: '7.0.1', direct: false }]);
  });
});

describe('readPublished', () => {
  const answer = (url?: string) => ({
    'dist-tags': { latest: '8.4.6' },
    time: { '8.4.6': '2026-12-24T09:00:00Z' },
    ...(url && { repository: { type: 'git', url } }),
  });

  it('links to the releases of a project on GitHub', () => {
    expect(readPublished('vite', answer('git+https://github.com/vitejs/vite.git'))).toEqual({
      latest: '8.4.6',
      publishedAt: new Date('2026-12-24T09:00:00Z'),
      releaseNotes: 'https://github.com/vitejs/vite/releases',
    });
  });

  it('links to the registry for all others', () => {
    expect(readPublished('vite', answer()).releaseNotes).toBe(
      'https://www.npmjs.com/package/vite?activeTab=versions',
    );
  });
});

describe('explain', () => {
  const until = new Date('2027-01-25T00:00:00Z');
  const published = (latest: string, day = '2027-01-10') => ({
    latest,
    publishedAt: new Date(day),
    releaseNotes: '',
  });

  it('has nothing to say about the newest version', () => {
    expect(explain('8.4.6', published('8.4.6'), until, 'A reason.')).toBeNull();
  });

  it('gives the recorded reason first', () => {
    expect(explain('6.0.3', published('7.1.2', '2027-01-30'), until, 'A reason.')).toBe(
      'A reason.',
    );
  });

  it('names versions that are too new, major versions, and ranges', () => {
    expect(explain('8.4.5', published('8.4.6', '2027-01-30'), until)).toMatch('Too new');
    expect(explain('8.4.5', published('9.0.0'), until)).toMatch('major version');
    expect(explain('0.5.8', published('0.6.0'), until)).toMatch('range');
  });
});

describe('GitHub Actions', () => {
  it('finds the major versions in use', () => {
    const workflow = `
      - uses: actions/checkout@v7
      - name: Publish
        uses: actions/deploy-pages@v5
      - uses: actions/checkout@v6
      - run: echo "uses: nothing/else@v1"`;
    expect(findActions([workflow])).toEqual(
      new Map([
        ['actions/checkout', new Set([7, 6])],
        ['actions/deploy-pages', new Set([5])],
      ]),
    );
  });

  it('finds the newest major version, and not the newest text', () => {
    const tags = ['v9', 'v10', 'v10.1.0', 'v11-beta'].map((tag) => `abc\trefs/tags/${tag}`);
    expect(newestMajor(tags.join('\n'))).toBe(10);
  });
});

describe('describeUpdates', () => {
  const until = new Date('2027-01-25T10:43:00Z');

  it('lists the changes, and what was left out with the reason', () => {
    const report = describeUpdates({
      until,
      changes: [
        { name: 'vite', from: '8.4.5', to: '8.4.6', direct: true },
        { name: 'rolldown', from: '1.5.1', to: '1.6.0', direct: false },
      ],
      packages: [
        {
          name: 'typescript',
          used: '6.0.3',
          latest: '7.1.2',
          reason: 'A reason.',
          releaseNotes: 'https://example.com/releases',
        },
      ],
      actions: [],
    });
    expect(report).toContain('- `vite`: 8.4.5 to 8.4.6');
    expect(report).toContain('<summary>1 package that others need</summary>');
    expect(report).toContain(
      '| `typescript` | 6.0.3 | 7.1.2 | A reason. | [Release notes](https://example.com/releases) |',
    );
    expect(report).toContain('Versions published after 2027-01-25 have to wait.');
    expect(report).not.toContain('GitHub Actions');
  });

  it('says when there is nothing to update', () => {
    expect(describeUpdates({ until, changes: [], packages: [], actions: [] })).toContain(
      'Nothing to update.',
    );
  });
});

it('has reasons only for packages that DuckDeck uses', () => {
  expect(readNames(packageJson)).toEqual(expect.arrayContaining(Object.keys(heldBack)));
});
