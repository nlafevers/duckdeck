import type { Bag, LimitRule, SpeciesGroup, StateRegulations, Taxon } from '../content/schema';

/*
 * The table of bag limits that a player fills in, changes, and confirms before a hunt (D-043). A
 * state with stored limits fills it in. For any other place the player does.
 */

/** A limit in the table. Null means that the player left it empty. */
type Limit = number | null;

/** A limit within a bag. Empty means that only the limit of the bag counts. */
export interface TableRule extends Omit<LimitRule, 'limit' | 'sources'> {
  limit: Limit;
  /** Whether the player added it, so that they can remove it again. */
  added?: true | undefined;
}

/** Birds that share a daily limit. Empty means that they may not be hunted. */
export interface TableBag extends Omit<Bag, 'limit' | 'rules' | 'sources'> {
  limit: Limit;
  rules: TableRule[];
}

export interface BagLimits {
  /** The ID of a state, or `elsewhere`. */
  region: string;
  /** The stored limits that filled in the table. Null when the player started from nothing. */
  stored: { season: string; checked: string } | null;
  bags: TableBag[];
  /** When the player confirmed the table as it is. Null after any change. */
  confirmed: string | null;
}

/** The choice for a place that is not one of the states. */
export const elsewhere = 'elsewhere';

/** The largest number a player can enter. */
export const mostBirds = 99;

const mergansers = ['hooded-merganser', 'common-merganser', 'red-breasted-merganser'];

/** The bags of a table that starts empty, by the groups or birds in them. */
const emptyBags: { id: string; name: string; groups?: SpeciesGroup[]; taxa?: string[] }[] = [
  {
    id: 'ducks',
    name: 'Ducks',
    groups: ['whistling-duck', 'dabbler', 'diver', 'sea-duck', 'stiff-tail'],
  },
  { id: 'mergansers', name: 'Mergansers', taxa: mergansers },
  { id: 'coots', name: 'Coots', taxa: ['american-coot'] },
  {
    id: 'canada-geese',
    name: 'Canada and Cackling Geese',
    taxa: ['canada-goose', 'cackling-goose'],
  },
  {
    id: 'white-fronted-geese',
    name: 'White-fronted Geese',
    taxa: ['greater-white-fronted-goose'],
  },
  { id: 'light-geese', name: 'Snow and Ross’s Geese', taxa: ['snow-goose', 'rosss-goose'] },
  { id: 'brant', name: 'Brant', taxa: ['brant'] },
  { id: 'swans', name: 'Swans', groups: ['swan'] },
  { id: 'cranes', name: 'Sandhill Cranes', taxa: ['sandhill-crane'] },
  {
    id: 'sora-virginia-rails',
    name: 'Soras and Virginia Rails',
    taxa: ['sora', 'virginia-rail'],
  },
  {
    id: 'king-clapper-rails',
    name: 'King and Clapper Rails',
    taxa: ['king-rail', 'clapper-rail'],
  },
  { id: 'gallinules', name: 'Gallinules', taxa: ['common-gallinule', 'purple-gallinule'] },
  { id: 'snipe', name: 'Snipe', taxa: ['wilsons-snipe'] },
  { id: 'woodcock', name: 'Woodcock', taxa: ['american-woodcock'] },
];

/** A table with the stored limits of a state. */
export function fillTable({ region, season, checked, bags }: StateRegulations): BagLimits {
  return {
    region,
    stored: { season, checked },
    bags: bags.map(({ id, name, taxa, limit, permit, note, rules }) => ({
      id,
      name,
      taxa,
      limit,
      permit,
      note,
      rules: rules.map(({ label, taxa, hensOnly, eachSpecies, limit, note }) => {
        return { label, taxa, hensOnly, eachSpecies, limit, note };
      }),
    })),
    confirmed: null,
  };
}

/** Whether the table is just as the stored limits of the state filled it in. */
export function isUnchanged({ bags }: BagLimits, state: StateRegulations): boolean {
  // Text, because fields that are undefined get lost when a table is saved.
  const describe = (all: readonly TableBag[]) =>
    JSON.stringify(
      all.map(({ id, taxa, limit, rules }) => [
        id,
        taxa,
        limit,
        rules.map((rule) => [rule.label, rule.taxa, rule.hensOnly, rule.eachSpecies, rule.limit]),
      ]),
    );
  return describe(bags) === describe(fillTable(state).bags);
}

/** A table without any limits. `closed` are the birds that no state lets anyone hunt. */
export function emptyTable(
  region: string,
  taxa: readonly Taxon[],
  closed: ReadonlySet<string>,
): BagLimits {
  return {
    region,
    stored: null,
    bags: emptyBags.map(({ id, name, groups = [], taxa: listed = [] }) => ({
      id,
      name,
      taxa: taxa
        .filter((taxon) => groups.includes(taxon.group) || listed.includes(taxon.id))
        .filter((taxon) => !closed.has(taxon.id))
        .map((taxon) => taxon.id),
      limit: null,
      rules: [],
    })),
    confirmed: null,
  };
}

function changeBag(
  table: BagLimits,
  bagId: string,
  change: (bag: TableBag) => TableBag,
): BagLimits {
  return {
    ...table,
    confirmed: null,
    bags: table.bags.map((bag) => (bag.id === bagId ? change(bag) : bag)),
  };
}

export function setBagLimit(table: BagLimits, bagId: string, limit: Limit): BagLimits {
  return changeBag(table, bagId, (bag) => ({ ...bag, limit }));
}

export function setRuleLimit(
  table: BagLimits,
  bagId: string,
  label: string,
  limit: Limit,
): BagLimits {
  return changeBag(table, bagId, (bag) => ({
    ...bag,
    rules: bag.rules.map((rule) => (rule.label === label ? { ...rule, limit } : rule)),
  }));
}

/** Adds a limit for one bird, or changes the one it already has. */
export function addRule(
  table: BagLimits,
  { id, commonName }: Pick<Taxon, 'id' | 'commonName'>,
  hensOnly: boolean,
  limit: number,
): BagLimits {
  const bag = table.bags.find(({ taxa }) => taxa.includes(id));
  if (!bag) return table;
  const same = bag.rules.find(
    (rule) =>
      rule.taxa.length === 1 && rule.taxa[0] === id && (rule.hensOnly ?? false) === hensOnly,
  );
  if (same) return setRuleLimit(table, bag.id, same.label, limit);
  const rule: TableRule = {
    label: hensOnly ? `${commonName}, hens` : commonName,
    taxa: [id],
    ...(hensOnly && { hensOnly }),
    limit,
    added: true,
  };
  return changeBag(table, bag.id, (changed) => ({ ...changed, rules: [...changed.rules, rule] }));
}

export function removeRule(table: BagLimits, bagId: string, label: string): BagLimits {
  return changeBag(table, bagId, (bag) => ({
    ...bag,
    rules: bag.rules.filter((rule) => !(rule.added && rule.label === label)),
  }));
}

/** Whether mergansers have a limit of their own, as in many states, or count as ducks. */
export function hasOwnMergansers({ bags }: BagLimits): boolean {
  return bags.some(({ id }) => id === 'mergansers');
}

/** Counts mergansers as ducks, or gives them a limit of their own again. */
export function switchMergansers(table: BagLimits): BagLimits {
  const isMerganser = (id: string) => mergansers.includes(id);
  const own = table.bags.find(({ id }) => id === 'mergansers');
  return {
    ...table,
    confirmed: null,
    bags: table.bags.flatMap((bag) => {
      if (bag.id === 'mergansers') return [];
      if (bag.id !== 'ducks') return [bag];
      if (own) {
        const taxa = [...bag.taxa, ...own.taxa];
        return [{ ...bag, taxa, rules: [...bag.rules, ...own.rules] }];
      }
      const areMergansers = (rule: TableRule) => rule.taxa.every(isMerganser);
      return [
        {
          ...bag,
          taxa: bag.taxa.filter((id) => !isMerganser(id)),
          rules: bag.rules.filter((rule) => !areMergansers(rule)),
        },
        {
          id: 'mergansers',
          name: 'Mergansers',
          taxa: bag.taxa.filter(isMerganser),
          limit: null,
          rules: bag.rules.filter(areMergansers),
        },
      ];
    }),
  };
}

/** Whether the table lets the player take any bird at all. */
export function isConfirmable({ bags }: BagLimits): boolean {
  return bags.some(({ limit }) => limit !== null && limit > 0);
}

export function confirmTable(table: BagLimits, now: Date): BagLimits {
  return isConfirmable(table) ? { ...table, confirmed: now.toISOString() } : table;
}

/** Whether a season such as "2026-27" is over. A new one starts on September 1. */
export function isPastSeason(season: string, now: Date): boolean {
  const start = Number(season.slice(0, 4));
  return now >= new Date(start + 1, 8, 1);
}

/** Whether the stored limits have been checked again since they filled in the table. */
export function hasNewerLimits({ stored }: BagLimits, state: StateRegulations): boolean {
  return stored === null || stored.checked < state.checked;
}
