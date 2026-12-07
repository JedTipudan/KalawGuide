import { getDatabase } from '../../database/migrations/init';
import { User, AuthSession, SignInCredentials, RegisterCredentials } from '../../types';
import { generateId, now } from '../../utils/helpers';
import { storage } from '../../utils/storage';
import { hashPassword, isLegacyHash, verifyPassword } from './passwords';
import { AccountLockedError, AttemptState, activeLock, registerFailure, wrongPasswordMessage } from './loginLimiter';

const SESSION_KEY = 'kalawguide_session';

export async function registerWithEmail(
  credentials: RegisterCredentials
): Promise<AuthSession> {
  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM users WHERE email = ?',
    [credentials.email.toLowerCase()]
  );
  if (existing) throw new Error('An account with this email already exists.');

  const passwordHash = await hashPassword(credentials.password);
  const userId = generateId();
  const timestamp = now();

  // The hash is stored with the user, so the account can sign in from any device that uses the
  // same database (all devices, when the shared online database is configured).
  await db.runAsync(
    `INSERT INTO users (id, email, display_name, role, provider, password_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'email', ?, ?, ?)`,
    [userId, credentials.email.toLowerCase(), credentials.displayName, credentials.role, passwordHash, timestamp, timestamp]
  );

  const user: User = {
    id: userId,
    email: credentials.email.toLowerCase(),
    displayName: credentials.displayName,
    role: credentials.role,
    provider: 'email',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return createSession(user);
}

export async function signInWithEmail(
  credentials: SignInCredentials
): Promise<AuthSession> {
  const db = await getDatabase();

  const row = await db.getFirstAsync<{
    id: string; email: string; display_name: string;
    avatar_url: string | null; role: string; provider: string;
    status: string; created_at: string; updated_at: string; password_hash: string | null;
    failed_login_count: number | null; locked_until: string | null;
  }>(
    'SELECT * FROM users WHERE email = ?',
    [credentials.email.toLowerCase()]
  );

  const email = credentials.email.toLowerCase();
  // Unknown emails are limited on this device too, and get the same answer as a wrong password,
  // so the form can't be used to find out which emails have accounts.
  if (!row) return failUnknownEmail(email);
  if (row.status === 'blocked') throw new Error('This account has been restricted by an administrator. Please contact support.');

  const attempts: AttemptState = { failedCount: row.failed_login_count ?? 0, lockedUntil: row.locked_until ?? null };
  const lock = activeLock(attempts);
  if (lock) throw new AccountLockedError(lock);

  // Accounts made before passwords moved into the database kept their hash on the device.
  const storedHash = row.password_hash ?? await storage.getItem(`pwd_${row.id}`);
  if (!storedHash && row.provider === 'google') {
    throw new Error('This account uses Google. Tap "Continue with Google" instead.');
  }
  if (!storedHash || !(await verifyPassword(credentials.password, storedHash))) {
    const next = registerFailure(attempts);
    await db.runAsync('UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?', [next.failedCount, next.lockedUntil, row.id]);
    if (next.locked) throw new AccountLockedError(next.lockedUntil!, Date.now(), true);
    throw new Error(wrongPasswordMessage(next.attemptsLeft));
  }
  if (attempts.failedCount > 0 || attempts.lockedUntil) {
    await db.runAsync('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?', [row.id]);
  }
  // Upgrade old or device-only hashes to the salted format, stored with the user.
  if (!row.password_hash || isLegacyHash(row.password_hash)) {
    await db.runAsync('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(credentials.password), row.id]);
  }

  const user: User = {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? undefined,
    role: row.role as User['role'],
    provider: row.provider as User['provider'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  return createSession(user);
}

export async function signInWithGoogle(googleUser: {
  id: string;
  email: string;
  name: string;
  picture?: string;
}): Promise<{ session: AuthSession; isNewUser: boolean }> {
  const db = await getDatabase();

  const existing = await db.getFirstAsync<{
    id: string; email: string; display_name: string;
    avatar_url: string | null; role: string; provider: string;
    status: string; created_at: string; updated_at: string;
  }>(
    'SELECT * FROM users WHERE email = ?',
    [googleUser.email.toLowerCase()]
  );

  if (existing) {
    if (existing.status === 'blocked') throw new Error('This account has been restricted by an administrator. Please contact support.');
    const user: User = {
      id: existing.id,
      email: existing.email,
      displayName: existing.display_name,
      avatarUrl: existing.avatar_url ?? undefined,
      role: existing.role as User['role'],
      provider: existing.provider as User['provider'],
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
    const session = await createSession(user);
    return { session, isNewUser: false };
  }

  const userId = generateId();
  const timestamp = now();

  // New Google users get 'tourist' as default — role-select screen will update it
  await db.runAsync(
    `INSERT INTO users (id, email, display_name, avatar_url, role, provider, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'tourist', 'google', ?, ?)`,
    [userId, googleUser.email.toLowerCase(), googleUser.name, googleUser.picture ?? null, timestamp, timestamp]
  );

  const user: User = {
    id: userId,
    email: googleUser.email.toLowerCase(),
    displayName: googleUser.name,
    avatarUrl: googleUser.picture,
    role: 'tourist',
    provider: 'google',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const session = await createSession(user);
  return { session, isNewUser: true };
}

const unknownEmailKey = (email: string) => `login_guard_${email.replace(/[^a-z0-9._-]/gi, '_')}`;

async function failUnknownEmail(email: string): Promise<never> {
  const key = unknownEmailKey(email);
  let attempts: AttemptState = { failedCount: 0, lockedUntil: null };
  try { attempts = { ...attempts, ...JSON.parse((await storage.getItem(key)) ?? '{}') }; } catch { /* corrupt: start over */ }
  const lock = activeLock(attempts);
  if (lock) throw new AccountLockedError(lock);
  const next = registerFailure(attempts);
  await storage.setItem(key, JSON.stringify({ failedCount: next.failedCount, lockedUntil: next.lockedUntil }));
  if (next.locked) throw new AccountLockedError(next.lockedUntil!, Date.now(), true);
  throw new Error(wrongPasswordMessage(next.attemptsLeft));
}

/** Admin: clear a lock early (e.g. the owner called support). */
export async function unlockUser(userId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE users SET failed_login_count = 0, locked_until = NULL, updated_at = ? WHERE id = ?', [now(), userId]);
}

async function createSession(user: User): Promise<AuthSession> {
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const token = generateId() + generateId();

  const session: AuthSession = { user, token, expiresAt };
  await storage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function restoreSession(): Promise<AuthSession | null> {
  try {
    const raw = await storage.getItem(SESSION_KEY);
    if (!raw) return null;

    const session: AuthSession = JSON.parse(raw);
    if (new Date(session.expiresAt) < new Date()) {
      await storage.deleteItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await storage.deleteItem(SESSION_KEY);
}

export async function updateUserRole(userId: string, role: User['role']): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE users SET role = ?, updated_at = ? WHERE id = ?',
    [role, now(), userId]
  );

  const raw = await storage.getItem(SESSION_KEY);
  if (raw) {
    const session: AuthSession = JSON.parse(raw);
    session.user.role = role;
    await storage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}
