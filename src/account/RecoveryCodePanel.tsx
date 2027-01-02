import { useState } from 'react';

interface RecoveryCodePanelProps {
  code: string;
  onDone: () => void;
}

/** Shows a new recovery code, which nobody can look up afterward. */
export function RecoveryCodePanel({ code, onDone }: RecoveryCodePanelProps) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="panel" aria-labelledby="account-code">
      <h2 id="account-code">Your recovery code</h2>
      <p>
        Write this code down, or save it where you keep passwords. It opens your account when you
        have lost your passkey or use a device that does not have it. Anyone who has the code can
        open your account.
      </p>
      <p className="account__code">
        <strong>{code}</strong>
      </p>
      <p>DuckDeck shows it only now. Without the passkey and the code, an account is lost.</p>
      <div className="actions">
        <button
          type="button"
          className="button button--quiet"
          onClick={() => {
            navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
            }, console.error);
          }}
        >
          Copy the code
        </button>
        <button type="button" className="button" onClick={onDone}>
          I saved it
        </button>
      </div>
      <p role="status">{copied && 'Copied.'}</p>
    </section>
  );
}
