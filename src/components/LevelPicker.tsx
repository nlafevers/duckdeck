import { useId } from 'react';
import { startingSkill } from '../game/elo';
import {
  answersToUnlock,
  levels,
  nextLevel,
  rulesOf,
  type Level,
  type Standing,
} from '../game/level';

interface LevelPickerProps {
  level: Level;
  standing: Standing;
  /** The player's estimated skill. */
  skill: number;
  onChange: (level: Level) => void;
}

/** Chooses among the unlocked levels, and shows what the next one needs. */
export function LevelPicker({ level, standing, skill, onChange }: LevelPickerProps) {
  const id = useId();
  const next = nextLevel(standing.unlocked);
  const shownSkill = Math.round(skill);

  function describeNext(): string {
    if (!next) return `You have unlocked every level. Your skill is ${String(shownSkill)}.`;
    const answersLeft = answersToUnlock - standing.answers;
    if (skill >= next.unlockSkill && answersLeft > 0) {
      const cards = answersLeft === 1 ? '1 more card' : `${String(answersLeft)} more cards`;
      return `Answer ${cards} at Level ${String(standing.unlocked)} to unlock Level ${String(next.level)}.`;
    }
    return `Your skill is ${String(shownSkill)}. Level ${String(next.level)} unlocks at ${String(next.unlockSkill)}.`;
  }

  const from = Math.max(startingSkill, rulesOf(standing.unlocked).unlockSkill);
  return (
    <div className="level">
      <label htmlFor={id}>Level</label>
      <select
        id={id}
        className="level__select"
        value={level}
        aria-describedby={`${id}-description`}
        onChange={(event) => {
          const chosen = levels.find((rules) => String(rules.level) === event.target.value);
          if (chosen) onChange(chosen.level);
        }}
      >
        {levels.map((rules) => {
          const locked = rules.level > standing.unlocked;
          return (
            <option key={rules.level} value={rules.level} disabled={locked}>
              {rules.level}: {rules.name}
              {locked && ' (locked)'}
            </option>
          );
        })}
      </select>
      <p id={`${id}-description`} className="level__description">
        {rulesOf(level).description}
      </p>
      {next && (
        <progress
          className="level__progress"
          aria-label={`Progress to Level ${String(next.level)}`}
          max={next.unlockSkill - from}
          value={Math.min(next.unlockSkill - from, Math.max(0, skill - from))}
        />
      )}
      <p className="level__next">{describeNext()}</p>
    </div>
  );
}
