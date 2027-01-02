import { useEffect, useRef } from 'react';
import {
  badShotCosts,
  decisionTimes,
  huntLengths,
  photoTimes,
  valueOf,
  type HuntChoice,
  type HuntLength,
  type HuntSettings,
} from './hunt';
import type { HuntNaming } from './hunt-score';
import { modeNames } from '../game/mode-names';
import { CheckboxGroup } from '../ui/CheckboxGroup';
import { describePoints, formatPoints } from '../game/describe-points';
import { RadioGroup } from '../ui/RadioGroup';
import { SelectField } from '../ui/SelectField';

/** The place whose limits the player confirmed. */
export interface HuntPlace {
  name: string;
  /** The bags that there are enough photos for. */
  choices: readonly HuntChoice[];
  /** What to know about the limits before using them, if anything. */
  warning: string | null;
}

interface HuntSetupScreenProps {
  /** Null while the player has not confirmed any bag limits. */
  place: HuntPlace | null;
  settings: HuntSettings;
  onChange: (settings: HuntSettings) => void;
  onBagLimits: () => void;
  onStart: () => void;
  onBack: () => void;
}

const lengthLabels = new Map<HuntLength, string>([
  [null, 'As many as it takes'],
  [20, 'Peak migration: 20'],
  [10, 'A trickle: 10'],
  [5, 'A lull: 5'],
]);

const namingOptions: { value: HuntNaming; label: string }[] = [
  { value: 'none', label: 'Go on to the next bird' },
  { value: 'choices', label: 'Choose its name among look-alikes' },
  { value: 'typed', label: 'Type its name' },
];

function describeTime(seconds: number | null): string {
  return seconds === null ? 'Unlimited' : `${String(seconds)} seconds`;
}

/** Where the player sets up a hunt. */
export function HuntSetupScreen({
  place,
  settings,
  onChange,
  onBagLimits,
  onStart,
  onBack,
}: HuntSetupScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const chosen = place?.choices.filter(({ bag }) => settings.bags.includes(bag.id)) ?? [];
  const limit = chosen.reduce((sum, choice) => sum + choice.limit, 0);
  const value = valueOf(limit, settings);
  const cost = settings.badShotCost * value;

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        {modeNames['hunt-challenge']}
      </h1>
      <p>
        Birds come by one at a time. Fire at the ones you may take, and hold on the others. Fill
        your bag before you let too many legal birds go.
      </p>
      <p className="panel" role="note">
        <strong>For training only.</strong> Before you really hunt, check the current regulations
        with your wildlife agency.
      </p>

      {place ? (
        <div className="panel">
          <p>
            The limits are the ones you confirmed for <strong>{place.name}</strong>.
          </p>
          {place.warning && <p className="notice">{place.warning}</p>}
          <button type="button" className="button button--quiet" onClick={onBagLimits}>
            See or change the limits
          </button>
        </div>
      ) : (
        <div className="panel">
          <p>First choose where you hunt, and confirm the bag limits there.</p>
          <button type="button" className="button" onClick={onBagLimits}>
            Set the bag limits
          </button>
        </div>
      )}
      {place?.choices.length === 0 && (
        <p className="notice" role="alert">
          There are too few photos of the birds that you may take there. If you use only downloaded
          photos, download more packs.
        </p>
      )}

      {place && chosen.length > 0 && (
        <>
          <CheckboxGroup
            legend="What do you hunt?"
            hint="A full bag is the limit of everything you choose."
            options={place.choices.map(({ bag, limit: own }) => ({
              id: bag.id,
              name: bag.name,
              description: `${String(own)} a day${bag.permit ? ', with a permit' : ''}`,
            }))}
            selected={settings.bags}
            onChange={(bags) => {
              onChange({ ...settings, bags });
            }}
          />
          <fieldset className="checkboxes">
            <legend>How do the birds come?</legend>
            <SelectField
              label="How many"
              options={huntLengths.map((value) => ({
                value,
                label: lengthLabels.get(value) ?? '',
              }))}
              selected={settings.length}
              onChange={(length) => {
                onChange({ ...settings, length });
              }}
            />
            <SelectField
              label="Time to decide"
              options={decisionTimes.map((value) => ({ value, label: describeTime(value) }))}
              selected={settings.decisionTime}
              onChange={(decisionTime) => {
                onChange({ ...settings, decisionTime });
              }}
            />
            <SelectField
              label="Time to see the photo"
              options={photoTimes.map((value) => ({ value, label: describeTime(value) }))}
              selected={settings.photoTime}
              onChange={(photoTime) => {
                onChange({ ...settings, photoTime });
              }}
            />
          </fieldset>
          <RadioGroup
            legend="After you shoot a bird"
            hint="Naming birds makes a perfect hunt worth more, but a bird that you name wrong earns nothing."
            options={namingOptions}
            selected={settings.naming}
            onChange={(naming) => {
              onChange({ ...settings, naming });
            }}
          />
          <fieldset className="checkboxes">
            <legend>Make it harder</legend>
            {settings.naming !== 'none' && (
              <div className="checkboxes__option">
                <label>
                  <input
                    type="checkbox"
                    checked={settings.strictNaming}
                    onChange={({ target }) => {
                      onChange({ ...settings, strictNaming: target.checked });
                    }}
                  />
                  A wrong name counts as a bad shot, for twice the points
                </label>
              </div>
            )}
            <div className="checkboxes__option">
              <label>
                <input
                  type="checkbox"
                  checked={!settings.showBag}
                  onChange={({ target }) => {
                    onChange({ ...settings, showBag: !target.checked });
                  }}
                />
                Keep count of the bag yourself
              </label>
            </div>
            <div className="checkboxes__option">
              <label>
                <input
                  type="checkbox"
                  checked={settings.strict}
                  onChange={({ target }) => {
                    onChange({ ...settings, strict: target.checked });
                  }}
                />
                Strict hunt: one bad shot ends it
              </label>
            </div>
          </fieldset>
          <RadioGroup
            legend="What does a bad shot cost?"
            hint="In perfect hunts. It does not change what a perfect hunt is worth."
            inRow
            options={badShotCosts.map((value) => ({ value, label: String(value) }))}
            selected={settings.badShotCost}
            onChange={(badShotCost) => {
              onChange({ ...settings, badShotCost });
            }}
          />
          {settings.length !== null && settings.length < limit && (
            <p>
              Only {settings.length} birds come by, so you cannot fill a bag of {limit}. Every bird
              you take still counts.
            </p>
          )}
          <p role="status">
            A full bag is {limit} {limit === 1 ? 'bird' : 'birds'}. A perfect hunt earns{' '}
            <strong>{describePoints(value)}</strong>, and each bad shot costs {formatPoints(cost)}.
          </p>
        </>
      )}
      <div className="sticky-bar">
        <button type="button" className="button" disabled={chosen.length === 0} onClick={onStart}>
          Start hunting
        </button>
        <button type="button" className="button button--quiet" onClick={onBack}>
          Back
        </button>
      </div>
    </main>
  );
}
