import { useEffect, useRef } from 'react';
import type { FilterOptions, Filters } from '../game/filters';
import { roundLengths } from '../game/round';
import type { Preferences } from '../storage/saved-preferences';
import { CheckboxGroup } from './CheckboxGroup';
import { RadioGroup } from './RadioGroup';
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
  onBagLimits: () => void;
  /** Opens the screen for beta testers. */
  onShare: () => void;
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
  onBagLimits,
  onShare,
  onDone,
}: SettingsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        Settings
      </h1>
      <RadioGroup
        legend="Cards per round"
        options={roundLengths.map((length) => ({ value: length, label: String(length) }))}
        selected={preferences.roundLength}
        inRow
        onChange={(roundLength) => {
          onPreferencesChange({ ...preferences, roundLength });
        }}
      />
      <RadioGroup
        legend={startingQuestion}
        hint="Where you start. Your answers soon count for more."
        options={startingLevels.map(({ level, label }) => ({ value: level, label }))}
        selected={preferences.startingLevel}
        onChange={(startingLevel) => {
          onPreferencesChange({ ...preferences, startingLevel });
        }}
      />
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
        <div className="checkboxes__option">
          <label>
            <input
              type="checkbox"
              checked={preferences.showRewards}
              aria-describedby="rewards-description"
              onChange={() => {
                onPreferencesChange({ ...preferences, showRewards: !preferences.showRewards });
              }}
            />
            Show badges and streaks
          </label>
          <p id="rewards-description" className="checkboxes__description">
            When this is off, DuckDeck still keeps count, so nothing is lost if you turn it on
            again.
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
      <button type="button" className="link-button" onClick={onBagLimits}>
        Bag limits
      </button>
      <button type="button" className="link-button" onClick={onShare}>
        I’m a beta tester
      </button>
    </main>
  );
}
