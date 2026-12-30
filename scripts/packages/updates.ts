import { z } from 'zod';

/*
 * Finds out what an update of the packages changed and what it left out, for the monthly pull
 * request (D-114).
 */

/** How long a new version has to be out. Harmful ones are usually found within days (D-115). */
const waitingDays = 7;

const lockfileSchema = z.object({
  packages: z.record(z.string(), z.object({ version: z.string().optional() })),
});

const packageJsonSchema = z.object({
  dependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string()),
});

const registrySchema = z.object({
  'dist-tags': z.object({ latest: z.string() }),
  time: z.record(z.string(), z.string()),
  repository: z.object({ url: z.string() }).optional().catch(undefined),
});

/** The versions in a lockfile, by the place of each package in `node_modules`. */
export type Versions = ReadonlyMap<string, string>;

export interface Change {
  name: string;
  /** Missing for a package that is new. */
  from?: string;
  /** Missing for a package that is gone. */
  to?: string;
  /** Whether `package.json` names it, and not only another package. */
  direct: boolean;
}

export interface Published {
  latest: string;
  publishedAt: Date;
  releaseNotes: string;
}

export interface LeftOut {
  name: string;
  used: string;
  latest: string;
  reason: string;
  releaseNotes: string;
}

export interface Report {
  /** Versions published later than this have to wait. */
  until: Date;
  changes: readonly Change[];
  packages: readonly LeftOut[];
  actions: readonly LeftOut[];
}

const folder = 'node_modules/';

export function readVersions(lockfile: unknown): Versions {
  return new Map(
    Object.entries(lockfileSchema.parse(lockfile).packages).flatMap(([place, { version }]) =>
      place.startsWith(folder) && version ? [[place, version] as const] : [],
    ),
  );
}

/** The packages that `package.json` names. */
export function readNames(packageJson: unknown): string[] {
  const { dependencies, devDependencies } = packageJsonSchema.parse(packageJson);
  return Object.keys({ ...dependencies, ...devDependencies }).sort();
}

/**
 * New versions count up to a week ago. When the lockfile was changed after that, they count up to
 * then: npm stops with an error when a version that is already in use would be too new.
 */
export function updatesUntil(now: Date, lockfileChangedAt: Date): Date {
  const weekAgo = now.getTime() - waitingDays * 24 * 60 * 60 * 1000;
  return new Date(Math.max(weekAgo, lockfileChangedAt.getTime()));
}

export function findChanges(
  before: Versions,
  after: Versions,
  directNames: readonly string[],
): Change[] {
  const places = [...new Set([...before.keys(), ...after.keys()])].sort();
  return places.flatMap((place) => {
    const from = before.get(place);
    const to = after.get(place);
    if (from === to) return [];
    const name = place.slice(place.lastIndexOf(folder) + folder.length);
    const direct = place === folder + name && directNames.includes(name);
    return [{ name, ...(from && { from }), ...(to && { to }), direct }];
  });
}

/** Reads what the npm registry says about a package. */
export function readPublished(name: string, answer: unknown): Published {
  const { 'dist-tags': tags, time, repository } = registrySchema.parse(answer);
  const publishedAt = time[tags.latest];
  if (publishedAt === undefined) throw new Error(`The registry gives no date for ${name}`);
  const project = /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(repository?.url ?? '')?.[1];
  return {
    latest: tags.latest,
    publishedAt: new Date(publishedAt),
    releaseNotes: project
      ? `https://github.com/${project}/releases`
      : `https://www.npmjs.com/package/${name}?activeTab=versions`,
  };
}

const majorOf = (version: string) => version.split('.')[0];

/** Why the newest version of a package is not in use, or null when it is. */
export function explain(
  used: string,
  { latest, publishedAt }: Published,
  until: Date,
  heldBack?: string,
): string | null {
  if (used === latest) return null;
  if (heldBack) return heldBack;
  if (publishedAt > until) return 'Too new, so it waits for the next run.';
  if (majorOf(used) !== majorOf(latest)) return 'A new major version, which may need changes.';
  return 'The version range in `package.json` does not allow it.';
}

/** The GitHub Actions that workflow files use, with the major version of each. */
export function findActions(workflows: readonly string[]): Map<string, Set<number>> {
  const actions = new Map<string, Set<number>>();
  for (const workflow of workflows) {
    for (const [, name = '', version] of workflow.matchAll(
      /^\s*(?:- )?uses: ([\w.-]+\/[\w.-]+)@v(\d+)\b/gm,
    )) {
      actions.set(name, (actions.get(name) ?? new Set()).add(Number(version)));
    }
  }
  return actions;
}

/** The newest major version among the tags that `git ls-remote --tags` lists. */
export function newestMajor(tags: string): number {
  return Math.max(
    0,
    ...[...tags.matchAll(/refs\/tags\/v(\d+)$/gm)].map(([, major]) => Number(major)),
  );
}

const count = (number: number, one: string, many: string) =>
  `${String(number)} ${number === 1 ? one : many}`;

function describeChange({ name, from, to }: Change): string {
  if (!from) return `- \`${name}\`: new, ${to ?? ''}`;
  if (!to) return `- \`${name}\`: no longer needed`;
  return `- \`${name}\`: ${from} to ${to}`;
}

function describeLeftOut(title: string, leftOut: readonly LeftOut[]): string[] {
  if (leftOut.length === 0) return [];
  return [
    `## ${title}`,
    [
      '| Name | In use | Newest | Why it waits | |',
      '| :--- | :--- | :--- | :--- | :--- |',
      ...leftOut.map(
        ({ name, used, latest, reason, releaseNotes }) =>
          `| \`${name}\` | ${used} | ${latest} | ${reason} | [Release notes](${releaseNotes}) |`,
      ),
    ].join('\n'),
  ];
}

/** As Markdown. */
export function describeUpdates({ until, changes, packages, actions }: Report): string {
  const direct = changes.filter((change) => change.direct);
  const indirect = changes.filter((change) => !change.direct);
  const day = until.toISOString().slice(0, 10);
  return [
    '## Updated packages',
    changes.length === 0
      ? `Nothing to update. Versions published after ${day} have to wait.`
      : `This changes only \`package-lock.json\`. Versions published after ${day} have to wait.`,
    ...(direct.length > 0 ? [direct.map(describeChange).join('\n')] : []),
    ...(indirect.length > 0
      ? [
          '<details>',
          `<summary>${count(indirect.length, 'package', 'packages')} that others need</summary>`,
          indirect.map(describeChange).join('\n'),
          '</details>',
        ]
      : []),
    ...describeLeftOut('Packages left out', packages),
    ...describeLeftOut('GitHub Actions to update by hand', actions),
  ].join('\n\n');
}
