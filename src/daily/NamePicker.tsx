import { useCallback, useEffect, useState } from 'react';
import { loadNameChoices, troubleOf, type AccountTrouble } from '../account/service';
import { troubleTexts } from '../account/account-texts';
import { RadioGroup } from '../ui/RadioGroup';

interface NamePickerProps {
  session: string;
  busy: boolean;
  /** What the button says, such as "Join the leaderboard". */
  action: string;
  onPick: (name: string) => void;
  onCancel: () => void;
}

/** Made-up names to choose from. Players cannot type one (D-104). */
export function NamePicker({ session, busy, action, onPick, onCancel }: NamePickerProps) {
  const [names, setNames] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<AccountTrouble | null>(null);

  const load = useCallback(() => {
    loadNameChoices(session).then(
      (loaded) => {
        setNames(loaded);
        setSelected(null);
        setTrouble(null);
      },
      (error: unknown) => {
        setTrouble(troubleOf(error));
      },
    );
  }, [session]);
  useEffect(load, [load]);

  return (
    <>
      <p>
        Everyone who opens DuckDeck can see the name you choose and your points. Nothing else about
        you is shown. You can leave at any time, which deletes both.
      </p>
      {names.length > 0 && (
        <RadioGroup
          legend="Choose a name"
          options={names.map((name) => ({ value: name, label: name }))}
          selected={selected}
          onChange={setSelected}
        />
      )}
      {trouble && (
        <p className="notice" role="alert">
          {troubleTexts[trouble]}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={busy || selected === null}
          onClick={() => {
            if (selected !== null) onPick(selected);
          }}
        >
          {action}
        </button>
        <button type="button" className="button button--quiet" onClick={load}>
          Show other names
        </button>
        <button type="button" className="button button--quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}
