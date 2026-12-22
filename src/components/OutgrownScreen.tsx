import { useEffect, useRef } from 'react';

interface OutgrownScreenProps {
  onPractice: () => void;
  onSettings: () => void;
  onHome: () => void;
}

/** Shown instead of a round when nothing is left to learn or review. */
export function OutgrownScreen({ onPractice, onSettings, onHome }: OutgrownScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen summary">
      <h1 ref={headingRef} tabIndex={-1}>
        You have outgrown these birds
      </h1>
      <p>
        Even the hardest questions about them are easy for you now, and none of them is due for
        review. Add a flyway or a pack for more birds, or come back when some have gone rusty.
      </p>
      <div className="actions">
        <button type="button" className="button" onClick={onPractice}>
          Practice anyway
        </button>
        <button type="button" className="button button--quiet" onClick={onSettings}>
          Settings
        </button>
        <button type="button" className="button button--quiet" onClick={onHome}>
          Home
        </button>
      </div>
    </main>
  );
}
