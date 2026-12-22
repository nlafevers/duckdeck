import { useEffect, useRef } from 'react';
import type { StartingLevel } from '../engine/player';
import type { FilterOptions, Filters } from '../game/filters';
import { roundLengths } from '../game/round';
import type { Preferences } from '../storage/saved-preferences';
import { CheckboxGroup } from './CheckboxGroup';
import { startingLevels, startingQuestion } from './starting-levels';

interface SettingsScreenProps {
  options: FilterOptions;
  filters: Filters;
  preferences: Preferences;
  /** How many species have photos under the current choices. */
  speciesCount: number;
  playable: boolean;
  saveFailed: boolean;
  onChange: (filters: Filters) => void;
  onPreferencesChange: (preferences: Preferences) => void;
  onDone: () => void;
}

export function SettingsScreen({
  options,
  filters,
  preferences,
  speciesCount,
  playable,
  saveFailed,
  onChange,
  onPreferencesChange,
  onDone,
}: SettingsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  function chooseLevel(startingLevel: StartingLevel) {
    onPreferencesChange({ ...preferences, startingLevel });
  }

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        Settings
      </h1>
      <fieldset className="checkboxes checkboxes--row">
        <legend>Cards per round</legend>
        {roundLengths.map((length) => (
          <div key={length} className="checkboxes__option">
            <label>
              <input
                type="radio"
                name="round-length"
                checked={length === preferences.roundLength}
                onChange={() => {
                  onPreferencesChange({ ...preferences, roundLength: length });
                }}
              />
              {length}
            </label>
          </div>
        ))}
      </fieldset>
      <fieldset className="checkboxes">
        <legend>{startingQuestion}</legend>
        <p className="checkboxes__hint">Where you start. Your answers soon count for more.</p>
        {startingLevels.map(({ level, label }) => (
          <div key={level} className="checkboxes__option">
            <label>
              <input
                type="radio"
                name="starting-level"
                checked={level === preferences.startingLevel}
                onChange={() => {
                  chooseLevel(level);
                }}
              />
              {label}
            </label>
          </div>
        ))}
      </fieldset>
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
        <div className="checkboxes__option">
          <label>
            <input
              type="checkbox"
              checked={preferences.suggestNames}
              aria-describedby="suggest-description"
              onChange={() => {
                onPreferencesChange({ ...preferences, suggestNames: !preferences.suggestNames });
              }}
            />
            Suggest names while I type
          </label>
          <p id="suggest-description" className="checkboxes__description">
            Shows a bird’s name once the letters fit no other bird.
          </p>
        </div>
      </div>
      <p role="status">
        {playable
          ? `Rounds draw from ${String(speciesCount)} species.`
          : 'These choices leave too few birds for a round. Turn on another flyway or pack, or play shorter rounds.'}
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
