import * as SQLite from 'expo-sqlite';
import { openFakeDatabase, resetDatabase } from '../../testing/fakeSqlite';
import { getDatabase } from '../../database/migrations/init';
import {
  getApprovalLockInfo,
  getOwnerBusinessAccess,
  isBusinessApproved,
  validateBusinessProfileInput,
} from './businessAccess';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

const open = SQLite.openDatabaseAsync as jest.Mock;
const ts = '2026-12-15T00:00:00Z';

beforeEach(() => {
  resetDatabase();
  open.mockReset();
  open.mockImplementation(async () => openFakeDatabase());
});

describe('validateBusinessProfileInput', () => {
  it('accepts valid required and optional fields', () => {
    const res = validateBusinessProfileInput({
      name: 'Dahican Surf Resort',
      description: 'Beachfront cabins and surf lessons.',
      address: 'Dahican, Mati City',
      contactNumber: '(087) 811-1234',
      email: 'hello@dahicansurf.ph',
      website: 'https://dahicansurf.ph',
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
    expect(res.messages).toEqual([]);
  });

  it('flags missing required fields and invalid optional formats', () => {
    const res = validateBusinessProfileInput({
      name: '  ',
      description: '',
      address: '',
      contactNumber: '123',
      email: 'not-an-email',
      website: 'dahican',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.name).toBeTruthy();
    expect(res.errors.description).toBeTruthy();
    expect(res.errors.address).toBeTruthy();
    expect(res.errors.contactNumber).toBeTruthy();
    expect(res.errors.email).toBeTruthy();
    expect(res.errors.website).toBeTruthy();
    expect(res.messages).toHaveLength(6);
  });
});

describe('getOwnerBusinessAccess', () => {
  it('blocks access when owner has no business yet', async () => {
    const access = await getOwnerBusinessAccess('owner-1');
    expect(access.status).toBe('none');
    expect(access.isApproved).toBe(false);
    expect(access.canManageBusiness).toBe(false);
  });

  it.each(['not_submitted', 'pending', 'rejected', 'suspended'] as const)(
    'blocks business management when status is %s',
    async status => {
      const db = await getDatabase();
      await db.runAsync(
        `INSERT INTO businesses (id, owner_id, name, description, category, address, image_urls, verification_status, is_active, created_at, updated_at)
         VALUES ('b1', 'owner-1', 'Test Resort', 'Desc', 'accommodation', 'Mati', '[]', ?, 1, ?, ?)`,
        [status, ts, ts]
      );
      const access = await getOwnerBusinessAccess('owner-1');
      expect(access.status).toBe(status);
      expect(access.isApproved).toBe(false);
      expect(access.canManageBusiness).toBe(false);
      expect(isBusinessApproved(status)).toBe(false);
      expect(getApprovalLockInfo(status).title).toBeTruthy();
    }
  );

  it('grants business management access only when status is approved', async () => {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO businesses (id, owner_id, name, description, category, address, image_urls, verification_status, is_active, created_at, updated_at)
       VALUES ('b1', 'owner-1', 'Approved Resort', 'Desc', 'accommodation', 'Mati', '[]', 'approved', 1, ?, ?)`,
      [ts, ts]
    );
    const access = await getOwnerBusinessAccess('owner-1');
    expect(access.status).toBe('approved');
    expect(access.isApproved).toBe(true);
    expect(access.canManageBusiness).toBe(true);
    expect(isBusinessApproved('approved')).toBe(true);
  });
});
