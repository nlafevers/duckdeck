import type { ModeBadge } from '../game/mode-awards';

/** What a hunt or a survey has just earned. */
export interface ResultAwards {
  /** The badges that the player did not have before. */
  badges: readonly ModeBadge[];
  streak: number;
}

/** A single hunt or survey is not a row yet. */
const streakStart = 2;

interface NewAwardsProps {
  /** Null when the player turned badges and streaks off. */
  awards: ResultAwards | null;
  /** What the streak counts, such as "Hunts in a row without a bad shot". */
  streakName: string;
}

/** New badges and the streak, on the result of a hunt or a survey. */
export function NewAwards({ awards, streakName }: NewAwardsProps) {
  if (!awards) return null;
  return (
    <>
      {awards.badges.map(({ id, name }) => (
        <p key={id} className="summary__award">
          Badge earned: <strong>{name}</strong>
        </p>
      ))}
      {awards.streak >= streakStart && (
        <p className="summary__award">
          {streakName}: <strong>{awards.streak}</strong>
        </p>
      )}
    </>
  );
}
