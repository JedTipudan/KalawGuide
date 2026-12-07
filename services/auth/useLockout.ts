import { useEffect, useState } from 'react';
import { formatWait, isAccountLockedError } from './loginLimiter';

/**
 * Sign-in screens: remembers the lock from the last failed attempt and ticks a countdown,
 * so the button stays disabled and shows "Try again in 4:12" until the lock ends.
 */
export function useLockout() {
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (Date.parse(lockedUntil) <= t) setLockedUntil(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const remainingMs = lockedUntil ? Math.max(0, Date.parse(lockedUntil) - nowMs) : 0;

  return {
    locked: remainingMs > 0,
    countdown: formatWait(remainingMs),
    /** Pass the sign-in error here; returns true when it was a lock. */
    noteError(e: unknown): boolean {
      if (!isAccountLockedError(e)) return false;
      setNowMs(Date.now());
      setLockedUntil(e.lockedUntil);
      return true;
    },
  };
}
