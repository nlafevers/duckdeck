import { useEffect, useEffectEvent, useState } from 'react';

interface CountdownProps {
  limitMs: number;
  onExpire: () => void;
}

/** Counts down from the moment it appears. */
export function Countdown({ limitMs, onExpire }: CountdownProps) {
  const [remaining, setRemaining] = useState(limitMs);
  const expire = useEffectEvent(onExpire);

  useEffect(() => {
    const end = performance.now() + limitMs;
    const ticking = setInterval(() => {
      setRemaining(Math.max(0, end - performance.now()));
    }, 200);
    const ending = setTimeout(() => {
      expire();
    }, limitMs);
    return () => {
      clearInterval(ticking);
      clearTimeout(ending);
    };
  }, [limitMs]);

  return (
    <p className="countdown">
      <span role="timer">{Math.ceil(remaining / 1000)}</span> seconds left
    </p>
  );
}
