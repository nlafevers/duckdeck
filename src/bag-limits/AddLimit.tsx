import { useState } from 'react';
import type { Taxon } from '../content/schema';
import { sexesLookAlike } from '../content/traits';
import { LimitField } from './LimitField';
import { SelectField } from '../ui/SelectField';

interface AddLimitProps {
  /** The birds that are in a bag, by name. */
  birds: readonly Taxon[];
  onAdd: (bird: Taxon, hensOnly: boolean, limit: number) => void;
}

/** Where the player adds a limit for one bird, such as 2 Redheads or no hens. */
export function AddLimit({ birds, onAdd }: AddLimitProps) {
  const [birdId, setBirdId] = useState<string | null>(null);
  const [hensOnly, setHensOnly] = useState(false);
  const [limit, setLimit] = useState<number | null>(null);
  const bird = birds.find(({ id }) => id === birdId);
  const canCountHens = bird !== undefined && !sexesLookAlike(bird);

  return (
    <fieldset className="checkboxes">
      <legend>Add a limit for one bird</legend>
      <p className="checkboxes__hint">
        It counts within the total. Enter 0 for a bird that you may not take.
      </p>
      <SelectField
        label="Bird"
        options={[
          { value: null, label: 'Choose a bird' },
          ...birds.map(({ id, commonName }) => ({ value: id, label: commonName })),
        ]}
        selected={birdId}
        onChange={setBirdId}
      />
      {canCountHens && (
        <div className="checkboxes__option">
          <label>
            <input
              type="checkbox"
              checked={hensOnly}
              onChange={() => {
                setHensOnly(!hensOnly);
              }}
            />
            Only hens
          </label>
        </div>
      )}
      <LimitField label="A day" context="for this bird" limit={limit} onChange={setLimit} />
      <button
        type="button"
        className="button button--quiet"
        disabled={!bird || limit === null}
        onClick={() => {
          if (!bird || limit === null) return;
          onAdd(bird, canCountHens && hensOnly, limit);
          setBirdId(null);
          setHensOnly(false);
          setLimit(null);
        }}
      >
        Add this limit
      </button>
    </fieldset>
  );
}
