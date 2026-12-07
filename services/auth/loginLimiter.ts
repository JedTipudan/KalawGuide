/**
 * Sign-in lockout, shared by tourists, business owners and admins.
 *
 *  • 5 wrong passwords in a row lock the account for 5 minutes.
 *  • If the attempts keep failing after a lock ends, each further lock is longer:
 *    5 min → 15 min → 30 min (the cap).
 *  • A correct password clears the count.
 *
 * The count and lock time are stored on the user row, so a lock made on a phone also applies on
 * the website and on other phones. Pure functions here; authService does the reads and writes.
 */

export const MAX_ATTEMPTS = 5;
const LOCK_STEPS_MS = [5 * 60_000, 15 * 60_000, 30 * 60_000];

export interface AttemptState {
  failedCount: number;
  lockedUntil: string | null;
}

/** Thrown while an account is locked. The screens use `lockedUntil` to show a countdown. */
export class AccountLockedError extends Error {
  readonly lockedUntil: string;
  /** True when this attempt is the one that started the lock. */
  readonly justLocked: boolean;
  constructor(lockedUntil: string, nowMs = Date.now(), justLocked = false) {
    super(lockedMessage(lockedUntil, nowMs));
    this.name = 'AccountLockedError';
    this.lockedUntil = lockedUntil;
    this.justLocked = justLocked;
  }
}

export function isAccountLockedError(e: unknown): e is AccountLockedError {
  return e instanceof Error && e.name === 'AccountLockedError' && typeof (e as AccountLockedError).lockedUntil === 'string';
}

/** The ISO time the account is locked until, or null when sign-in is allowed. */
export function activeLock(state: AttemptState, nowMs = Date.now()): string | null {
  if (!state.lockedUntil) return null;
  return Date.parse(state.lockedUntil) > nowMs ? state.lockedUntil : null;
}

/** The new state after a wrong password. `locked` says this attempt started a lock. */
export function registerFailure(state: AttemptState, nowMs = Date.now()): AttemptState & { locked: boolean; attemptsLeft: number } {
  const failedCount = state.failedCount + 1;
  if (failedCount % MAX_ATTEMPTS === 0) {
    const step = Math.min(failedCount / MAX_ATTEMPTS, LOCK_STEPS_MS.length) - 1;
    const lockedUntil = new Date(nowMs + LOCK_STEPS_MS[step]).toISOString();
    return { failedCount, lockedUntil, locked: true, attemptsLeft: 0 };
  }
  return { failedCount, lockedUntil: state.lockedUntil, locked: false, attemptsLeft: MAX_ATTEMPTS - (failedCount % MAX_ATTEMPTS) };
}

export function formatWait(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function lockedMessage(lockedUntil: string, nowMs = Date.now()): string {
  const mins = Math.max(1, Math.ceil((Date.parse(lockedUntil) - nowMs) / 60_000));
  return `Too many failed sign-in attempts. For your security this account is locked. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`;
}

export function wrongPasswordMessage(attemptsLeft: number): string {
  return attemptsLeft <= 2
    ? `Incorrect email or password. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left before the account is locked.`
    : 'Incorrect email or password. Please try again.';
}
