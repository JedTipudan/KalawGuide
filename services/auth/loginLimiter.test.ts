import {
  AccountLockedError, MAX_ATTEMPTS, activeLock, formatWait, isAccountLockedError,
  registerFailure, wrongPasswordMessage,
} from './loginLimiter';

const T0 = Date.parse('2026-12-07T08:00:00Z');
const MIN = 60_000;

function failTimes(n: number, nowMs = T0) {
  let s = { failedCount: 0, lockedUntil: null as string | null };
  let last = registerFailure(s, nowMs);
  for (let i = 0; i < n; i++) { last = registerFailure(s, nowMs); s = last; }
  return last;
}

describe('sign-in lockout', () => {
  it('allows 4 wrong passwords and counts down the attempts left', () => {
    expect(failTimes(1).attemptsLeft).toBe(4);
    expect(failTimes(4)).toMatchObject({ locked: false, attemptsLeft: 1, lockedUntil: null });
  });

  it('locks for 5 minutes on the 5th wrong password', () => {
    const s = failTimes(MAX_ATTEMPTS);
    expect(s.locked).toBe(true);
    expect(Date.parse(s.lockedUntil!) - T0).toBe(5 * MIN);
    expect(activeLock(s, T0 + 4 * MIN)).toBe(s.lockedUntil);
    expect(activeLock(s, T0 + 5 * MIN)).toBeNull();
  });

  it('makes repeat locks longer: 5, then 15, then 30 minutes (capped)', () => {
    expect(Date.parse(failTimes(10).lockedUntil!) - T0).toBe(15 * MIN);
    expect(Date.parse(failTimes(15).lockedUntil!) - T0).toBe(30 * MIN);
    expect(Date.parse(failTimes(25).lockedUntil!) - T0).toBe(30 * MIN);
  });

  it('carries the lock time on the error so screens can count down', () => {
    const until = new Date(T0 + 5 * MIN).toISOString();
    const e = new AccountLockedError(until, T0, true);
    expect(isAccountLockedError(e)).toBe(true);
    expect(isAccountLockedError(new Error('x'))).toBe(false);
    expect(e.justLocked).toBe(true);
    expect(e.message).toMatch(/Try again in 5 minutes/);
  });

  it('formats the countdown and warns when few attempts remain', () => {
    expect(formatWait(4 * MIN + 12_000)).toBe('4:12');
    expect(formatWait(-5)).toBe('0:00');
    expect(wrongPasswordMessage(4)).toBe('Incorrect email or password. Please try again.');
    expect(wrongPasswordMessage(1)).toMatch(/1 attempt left/);
  });
});
