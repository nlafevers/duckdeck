import { useEffect, useRef } from 'react';
import type { FederalRegulations, NoBag, StateRegulations, Taxon } from '../content/schema';
import {
  addRule,
  confirmTable,
  elsewhere,
  hasNewerLimits,
  hasOwnMergansers,
  isConfirmable,
  isPastSeason,
  removeRule,
  setBagLimit,
  setRuleLimit,
  switchMergansers,
  type BagLimits,
} from '../game/bag-limits';
import { modeNames } from '../game/mode-names';
import { AddLimit } from './AddLimit';
import { LimitField } from './LimitField';
import { SelectField } from './SelectField';

interface BagLimitsScreenProps {
  states: readonly { id: string; name: string }[];
  /** The stored limits of the chosen state, if there are any. */
  stored: StateRegulations | null;
  federal: FederalRegulations;
  birds: readonly Taxon[];
  /** Null until the player chooses a place. */
  table: BagLimits | null;
  saveFailed: boolean;
  onChooseRegion: (region: string) => void;
  onChange: (table: BagLimits) => void;
  /** Replaces the table with the stored limits, or with an empty one. */
  onStartOver: () => void;
  onDone: () => void;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

function formatSeason(season: string): string {
  return season.replace('-', '–');
}

/** Birds that belong in no bag, with the reasons. */
function ClosedBirds({ entries, birds }: { entries: readonly NoBag[]; birds: readonly Taxon[] }) {
  return (
    <ul>
      {entries.map(({ taxa, reason }) => (
        <li key={taxa.join()}>
          <strong>
            {birds
              .filter(({ id }) => taxa.includes(id))
              .map(({ commonName }) => commonName)
              .join(', ')}
            :
          </strong>{' '}
          {reason}
        </li>
      ))}
    </ul>
  );
}

/** Where the player fills in, changes, and confirms the bag limits for a hunt (D-043). */
export function BagLimitsScreen({
  states,
  stored,
  federal,
  birds,
  table,
  saveFailed,
  onChooseRegion,
  onChange,
  onStartOver,
  onDone,
}: BagLimitsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const now = new Date();
  const place = states.find(({ id }) => id === table?.region)?.name ?? null;
  const inBags = new Set(table?.bags.flatMap(({ taxa }) => taxa));
  const sources = [...(stored?.sources ?? []), ...(place ? federal.sources : [])].filter(
    ({ url }, index, all) => all.findIndex((other) => other.url === url) === index,
  );

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        Bag limits
      </h1>
      <p>{modeNames['hunt-challenge']} judges every shot by these limits.</p>
      <p className="panel" role="note">
        <strong>For training only.</strong> Limits change every year, and they can differ by zone
        and date. Before you hunt, check the current regulations with your wildlife agency.
      </p>
      <div className="checkboxes checkboxes--single">
        <SelectField
          label="State"
          options={[
            ...(table ? [] : [{ value: null, label: 'Choose a state' }]),
            ...states.map(({ id, name }) => ({ value: id, label: name })),
            { value: elsewhere, label: 'Somewhere else' },
          ]}
          selected={table?.region ?? null}
          onChange={(region) => {
            if (region !== null) onChooseRegion(region);
          }}
        />
      </div>

      {table && (
        <>
          {stored ? (
            <p>
              These are {place}’s limits for the {formatSeason(stored.season)} season, last checked
              on {dateFormat.format(new Date(`${stored.checked}T12:00`))}. Where zones or dates
              differ, you see the strictest limit. You can change every number.
            </p>
          ) : (
            <p>
              DuckDeck has no limits for {place ?? 'this place'} yet, so enter your own. Leave a
              limit empty if you may not hunt those birds.
            </p>
          )}
          {stored && isPastSeason(stored.season, now) && (
            <p className="notice" role="alert">
              The {formatSeason(stored.season)} season is over, so these limits may be out of date.
              Compare them with the current regulations.
            </p>
          )}
          {stored && hasNewerLimits(table, stored) && (
            <div role="alert">
              <p>
                DuckDeck has newer limits for {place} than this table. They replace the numbers in
                it.
              </p>
              <button type="button" className="button" onClick={onStartOver}>
                Use the new limits
              </button>
            </div>
          )}

          {table.bags.map((bag) => (
            <fieldset key={bag.id} className="checkboxes">
              <legend>{bag.name}</legend>
              {(bag.note ?? bag.permit) && (
                <p className="checkboxes__hint">
                  {bag.note ?? 'Hunting them takes a special permit.'}
                </p>
              )}
              {!table.stored && bag.id === 'ducks' && (
                <div className="checkboxes__option">
                  <label>
                    <input
                      type="checkbox"
                      checked={!hasOwnMergansers(table)}
                      onChange={() => {
                        onChange(switchMergansers(table));
                      }}
                    />
                    Mergansers count as ducks
                  </label>
                </div>
              )}
              <LimitField
                label="Total a day"
                context={`for ${bag.name}`}
                limit={bag.limit}
                onChange={(limit) => {
                  onChange(setBagLimit(table, bag.id, limit));
                }}
              />
              {bag.rules.map(({ label, note, limit, added }) => (
                <LimitField
                  key={label}
                  label={label}
                  note={note}
                  limit={limit}
                  onChange={(changed) => {
                    onChange(setRuleLimit(table, bag.id, label, changed));
                  }}
                  onRemove={
                    added &&
                    (() => {
                      onChange(removeRule(table, bag.id, label));
                    })
                  }
                />
              ))}
            </fieldset>
          ))}
          <AddLimit
            birds={birds
              .filter(({ id }) => inBags.has(id))
              .sort((a, b) => a.commonName.localeCompare(b.commonName))}
            onAdd={(bird, hensOnly, limit) => {
              onChange(addRule(table, bird, hensOnly, limit));
            }}
          />

          {place && (
            <section className="panel" aria-labelledby="no-bag">
              <h2 id="no-bag">Birds without a season</h2>
              <ClosedBirds entries={[...(stored?.noBag ?? []), ...federal.noBag]} birds={birds} />
            </section>
          )}
          {sources.length > 0 && (
            <section className="panel" aria-labelledby="limit-sources">
              <h2 id="limit-sources">Official sources</h2>
              <ul>
                {sources.map(({ url, title, publisher }) => (
                  <li key={url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      {title}
                    </a>
                    , {publisher}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {saveFailed && (
            <p className="notice" role="alert">
              Your limits could not be saved on this device. They last until you close DuckDeck.
            </p>
          )}
          <p role="status">
            {table.confirmed
              ? `You confirmed these limits on ${dateFormat.format(new Date(table.confirmed))}.`
              : isConfirmable(table)
                ? 'Compare the numbers with the current regulations, and then confirm them.'
                : 'Enter at least one limit, and then confirm the table.'}
          </p>
          {!table.confirmed && (
            <button
              type="button"
              className="button"
              disabled={!isConfirmable(table)}
              onClick={() => {
                onChange(confirmTable(table, new Date()));
              }}
            >
              Confirm these limits
            </button>
          )}
          <button type="button" className="link-button" onClick={onStartOver}>
            {stored ? `Go back to ${place ?? 'the state'}’s stored limits` : 'Clear all limits'}
          </button>
        </>
      )}
      <button type="button" className="button button--quiet" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
