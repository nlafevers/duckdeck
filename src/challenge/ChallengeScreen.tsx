import { useEffect, useRef } from 'react';
import {
  answerTimes,
  photoTimes,
  showsAllBirds,
  type AnswerWay,
  type BirdSet,
  type ChallengeSettings,
  type Naming,
} from './challenge';
import { modeNames } from '../game/mode-names';
import { RadioGroup } from '../ui/RadioGroup';
import { SelectField } from '../ui/SelectField';

interface ChallengeScreenProps {
  /** The sets of birds that the player's flyways and packs have enough photos of. */
  sets: readonly BirdSet[];
  settings: ChallengeSettings;
  /** The set that the settings choose. */
  selected: BirdSet;
  /** How many cards the player wants in a round. */
  roundLength: number;
  onChange: (settings: ChallengeSettings) => void;
  onStart: () => void;
  onBack: () => void;
}

const namingOptions: { value: Naming; label: string }[] = [
  { value: 'species', label: 'The species' },
  { value: 'sex', label: 'The species, and drake or hen' },
  {
    value: 'everything',
    label: 'Everything: species, kind of goose, sex, age, and eclipse plumage',
  },
];

const answerOptions: { value: AnswerWay; label: string }[] = [
  { value: 'choices', label: 'Choose among look-alikes' },
  { value: 'typed', label: 'Type the name' },
];

function describeTime(seconds: number | null): string {
  return seconds === null ? 'Unlimited' : `${String(seconds)} seconds`;
}

function describeSet(set: BirdSet): string {
  if (!showsAllBirds(set)) return `${String(set.taxa.length)} species`;
  return set.taxa.map(({ commonName }) => commonName).join(', ');
}

/** Where the player sets the difficulty of an ID challenge. */
export function ChallengeScreen({
  sets,
  settings,
  selected,
  roundLength,
  onChange,
  onStart,
  onBack,
}: ChallengeScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const cards = Math.min(roundLength, selected.photoCount);

  return (
    <main className="screen settings">
      <h1 ref={headingRef} tabIndex={-1}>
        {modeNames['id-challenge']}
      </h1>
      <p>
        You set the difficulty. Harder questions pay more points. Birds that you miss come up for
        review in {modeNames.learning}.
      </p>
      <RadioGroup
        legend="Which birds?"
        hint="Rare birds and groups include the birds they are mistaken for."
        options={sets.map((set) => ({
          value: set.id,
          label: set.name,
          description: describeSet(set),
        }))}
        selected={selected.id}
        onChange={(birds) => {
          onChange({ ...settings, birds });
        }}
      />
      <RadioGroup
        legend="What do you name?"
        hint="As far as the photo shows it."
        options={namingOptions}
        selected={settings.naming}
        onChange={(naming) => {
          onChange({ ...settings, naming });
        }}
      />
      {showsAllBirds(selected) ? (
        <p>With so few birds, you choose among all of them.</p>
      ) : (
        <RadioGroup
          legend="How do you answer?"
          options={answerOptions}
          selected={settings.answerBy}
          onChange={(answerBy) => {
            onChange({ ...settings, answerBy });
          }}
        />
      )}
      <fieldset className="checkboxes">
        <legend>How much time?</legend>
        <SelectField
          label="To answer"
          options={answerTimes.map((value) => ({ value, label: describeTime(value) }))}
          selected={settings.answerTime}
          onChange={(answerTime) => {
            onChange({ ...settings, answerTime });
          }}
        />
        <SelectField
          label="To see the photo"
          options={photoTimes.map((value) => ({ value, label: describeTime(value) }))}
          selected={settings.photoTime}
          onChange={(photoTime) => {
            onChange({ ...settings, photoTime });
          }}
        />
      </fieldset>
      {cards < roundLength && (
        <p>There are {cards} photos of these birds, so the round is that long.</p>
      )}
      <div className="sticky-bar">
        <button type="button" className="button" onClick={onStart}>
          Start challenge
        </button>
        <button type="button" className="button button--quiet" onClick={onBack}>
          Back
        </button>
      </div>
    </main>
  );
}
