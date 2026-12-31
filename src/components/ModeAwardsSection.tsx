import type { ReactNode } from 'react';
import type { ModeAwards, ModeBadge } from '../game/mode-awards';

interface ModeAwardsSectionProps {
  id: string;
  title: string;
  awards: ModeAwards;
  /** What the streak counts, such as "Hunts in a row without a bad shot". */
  streakName: string;
  /** How to earn the badges. */
  children: ReactNode;
}

/** Rounded down, so that only an earned badge can be at 100%. */
function describeProgress({ earned, best }: ModeBadge): string {
  if (earned) return 'badge earned';
  return best > 0 ? `best ${String(Math.floor(best * 100))}%` : 'not yet';
}

/** The badges and the streak of hunts or surveys, in the field journal. */
export function ModeAwardsSection({
  id,
  title,
  awards: { badges, streak },
  streakName,
  children,
}: ModeAwardsSectionProps) {
  return (
    <section className="journal__group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className="journal__rule">{children}</p>
      <p>
        {streakName}: <strong>{streak.current}</strong>
        {streak.longest > streak.current && ` · Longest: ${String(streak.longest)}`}
      </p>
      <ul className="journal__badges" aria-label={`${title} badges`}>
        {badges.map((badge) => (
          <li key={badge.id} className={badge.earned ? 'badge badge--earned' : 'badge'}>
            {badge.name}: {describeProgress(badge)}
          </li>
        ))}
      </ul>
    </section>
  );
}
