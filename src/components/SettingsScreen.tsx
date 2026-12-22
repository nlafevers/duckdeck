import { useEffect, useRef } from 'react';
import type { FilterOptions, Filters } from '../game/filters';
import { CheckboxGroup } from './CheckboxGroup';

interface SettingsScreenProps {
  options: FilterOptions;
  filters: Filters;
  /** How many species have photos under the current choices. */
  speciesCount: number;
  playable: boolean;
  saveFailed: boolean;
  onChange: (filters: Filters) => void;
  onDone: () => void;
}

export function SettingsScreen({
  options,
  filters,
  speciesCount,
  playable,
  saveFailed,
  onChange,
  onDone,
}: SettingsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        Flyways and packs
      </h1>
      <CheckboxGroup
        legend="Flyways"
        hint="Practice birds that regularly occur in these flyways. At least one stays on."
        options={options.flyways}
        selected={filters.flyways}
        onChange={(flyways) => {
          onChange({ ...filters, flyways });
        }}
      />
      <CheckboxGroup
        legend="Packs"
        hint="Practice birds from these packs. At least one stays on."
        options={options.packs}
        selected={filters.packs}
        onChange={(packs) => {
          onChange({ ...filters, packs });
        }}
      />
      <div className="checkboxes checkboxes--single">
        <div className="checkboxes__option">
          <label>
            <input
              type="checkbox"
              checked={filters.distantLookAlikes}
              aria-describedby="look-alikes-description"
              onChange={() => {
                onChange({ ...filters, distantLookAlikes: !filters.distantLookAlikes });
              }}
            />
            Add look-alikes from other flyways
          </label>
          <p id="look-alikes-description" className="checkboxes__description">
            Wrong answers can include a similar bird that does not regularly occur in your flyways.
            This makes rounds harder.
          </p>
        </div>
      </div>
      <p role="status">
        {playable
          ? `Rounds draw from ${String(speciesCount)} species.`
          : 'These choices leave too few birds for a round. Turn on another flyway or pack.'}
      </p>
      {saveFailed && (
        <p className="notice" role="alert">
          Your choices could not be saved on this device. They last until you close DuckDeck.
        </p>
      )}
      <button type="button" className="button" onClick={onDone}>
        Done
      </button>
    </main>
  );
}
