import { useEffect, useRef } from 'react';
import type { StartingLevel } from '../engine/player';
import { startingLevels, startingQuestion } from './starting-levels';

interface StartingScreenProps {
  onChoose: (level: StartingLevel) => void;
  onBack: () => void;
}

/** Asks new players once what they know, so that the first round is not too easy or too hard. */
export function StartingScreen({ onChoose, onBack }: StartingScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="screen starting">
      <h1 ref={headingRef} tabIndex={-1}>
        {startingQuestion}
      </h1>
      <p>
        This sets your first round. After that, your answers do. You can change it in the settings.
      </p>
      <div className="starting__levels">
        {startingLevels.map(({ level, label, description }) => (
          <button
            key={level}
            type="button"
            className="choice starting__level"
            aria-label={label}
            aria-describedby={`level-${level}`}
            onClick={() => {
              onChoose(level);
            }}
          >
            {label}
            <span id={`level-${level}`}>{description}</span>
          </button>
        ))}
      </div>
      <button type="button" className="button button--quiet" onClick={onBack}>
        Back
      </button>
    </main>
  );
}
