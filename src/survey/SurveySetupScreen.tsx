import { useEffect, useRef } from 'react';
import { modeNames } from '../game/mode-names';
import { photoTimes, surveyLengths, type SurveyNaming, type SurveySettings } from './survey';
import { describePoints } from '../game/describe-points';
import { RadioGroup } from '../ui/RadioGroup';
import { SelectField } from '../ui/SelectField';

interface SurveySetupScreenProps {
  settings: SurveySettings;
  /** What a report without a mistake is worth with these settings, at most. */
  value: number;
  /** Whether there are enough photos with these settings. */
  playable: boolean;
  onChange: (settings: SurveySettings) => void;
  onStart: () => void;
  onBack: () => void;
}

const namingOptions: { value: SurveyNaming; label: string }[] = [
  { value: 'list', label: 'Choose from a list with look-alikes' },
  { value: 'typed', label: 'Type the names' },
];

/** Where the player sets up a survey. */
export function SurveySetupScreen({
  settings,
  value,
  playable,
  onChange,
  onStart,
  onBack,
}: SurveySetupScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        {modeNames['survey-challenge']}
      </h1>
      <p>
        Photos go by one after another, without questions. Count every bird you see. Then report
        which species were there, and how many of each.
      </p>
      <RadioGroup
        legend="How many photos?"
        hint="The same species can come by more than once."
        inRow
        options={surveyLengths.map((length) => ({ value: length, label: String(length) }))}
        selected={settings.length}
        onChange={(length) => {
          onChange({ ...settings, length });
        }}
      />
      <fieldset className="checkboxes">
        <legend>How fast do they go by?</legend>
        <SelectField
          label="Time to see each photo"
          options={photoTimes.map((time) => ({
            value: time,
            label: time === null ? 'Unlimited' : `${String(time)} seconds`,
          }))}
          selected={settings.photoTime}
          onChange={(photoTime) => {
            onChange({ ...settings, photoTime });
          }}
        />
      </fieldset>
      <RadioGroup
        legend="How do you name the birds?"
        hint="Typing is harder, so it is worth more."
        options={namingOptions}
        selected={settings.naming}
        onChange={(naming) => {
          onChange({ ...settings, naming });
        }}
      />
      <fieldset className="checkboxes">
        <legend>Make it harder</legend>
        <div className="checkboxes__option">
          <label>
            <input
              type="checkbox"
              checked={settings.sexes}
              onChange={({ target }) => {
                onChange({ ...settings, sexes: target.checked });
              }}
            />
            Count drakes and hens apart, where they look different
          </label>
        </div>
      </fieldset>
      {playable ? (
        <p role="status">
          A report without a mistake earns up to <strong>{describePoints(value)}</strong>. Mistakes
          lower it, but never below zero.
        </p>
      ) : (
        <p className="notice" role="alert">
          There are too few photos for a survey with these choices. Turn on another flyway or pack
          in the settings, or download more photos.
        </p>
      )}
      <div className="sticky-bar">
        <button type="button" className="button" disabled={!playable} onClick={onStart}>
          Start the survey
        </button>
        <button type="button" className="button button--quiet" onClick={onBack}>
          Back
        </button>
      </div>
    </main>
  );
}
