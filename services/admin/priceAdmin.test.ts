jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }));

import * as SQLite from 'expo-sqlite';
import { openFakeDatabase, resetDatabase } from '../../testing/fakeSqlite';
import { getDatabase } from '../../database/migrations/init';
import { SAMPLE_PRICE_NOTE } from '../../database/seeds/demoContent';
import {
  ADMIN_ESTIMATE_NOTE, addListingPrice, getBusinessPin, getBusinessPrices, removePrice, setBusinessPin,
  updatePrice, validatePrice,
} from './priceAdmin';
import { filterPlaces, loadMapPlaces } from '../../features/map/mapPlaces';

const open = SQLite.openDatabaseAsync as jest.Mock;
const ts = '2026-12-01T00:00:00Z';

beforeEach(async () => {
  resetDatabase();
  open.mockReset();
  open.mockImplementation(async () => openFakeDatabase());
  const db = await getDatabase();
  const biz = `INSERT INTO businesses (id, owner_id, name, description, category, address, verification_status, is_active, latitude, longitude, created_at, updated_at)
               VALUES (?, 'o1', ?, 'x', ?, 'Dahican, Mati', ?, 1, ?, ?, ?, ?)`;
  await db.runAsync(biz, ['b1', 'Sunrise Resort', 'accommodation', 'approved', 6.92, 126.28, ts, ts]);
  await db.runAsync(biz, ['b2', 'Pending Inn', 'accommodation', 'pending', 6.93, 126.28, ts, ts]);
  await db.runAsync(
    `INSERT INTO listing_prices (id, business_id, title, amount, unit, category, conditions, is_active, created_at, updated_at)
     VALUES ('p1', 'b1', 'Fan room', 1500, 'per room per night', 'room_rate', ?, 1, ?, ?)`, [SAMPLE_PRICE_NOTE, ts, ts]);
  await db.runAsync(
    `INSERT INTO business_services (id, business_id, name, price, price_verified, duration, created_at, updated_at)
     VALUES ('s1', 'b1', 'Surf lesson', 800, 0, '1 hour', ?, ?)`, [ts, ts]);
  await db.runAsync(
    `INSERT INTO business_products (id, business_id, name, price, price_verified, created_at, updated_at)
     VALUES ('r1', 'b1', 'Sunscreen', 250, 1, ?, ?)`, [ts, ts]);
  await db.runAsync("INSERT INTO destination_categories VALUES ('c1', 'Nature', '🌳', '#197151')");
  await db.runAsync(
    `INSERT INTO destinations (id, name, description, category_id, location, latitude, longitude, estimated_fee, fee_verified, is_featured, is_active, image_urls, created_at, updated_at)
     VALUES ('d1', 'Sleeping Dinosaur', 'x', 'c1', 'Mamali, Mati City', 6.89025, 126.1802, 10, 1, 1, 1, '[]', ?, ?)`, [ts, ts]);
});

describe('admin price editing', () => {
  it('lists every price tourists see, with its verified label', async () => {
    const prices = await getBusinessPrices('b1');
    expect(prices.map(p => [p.kind, p.title, p.amount, p.verified])).toEqual([
      ['listing', 'Fan room', 1500, false],
      ['service', 'Surf lesson', 800, false],
      ['product', 'Sunscreen', 250, true],
    ]);
  });

  it('saves an edited estimate so the demo refresh cannot overwrite it', async () => {
    const [room] = await getBusinessPrices('b1');
    await updatePrice({ ...room, amount: 1800 });
    const db = await getDatabase();
    // The demo-content refresh only updates rows that still carry SAMPLE_PRICE_NOTE.
    await db.runAsync('UPDATE listing_prices SET amount = 999 WHERE id = ? AND conditions = ?', ['p1', SAMPLE_PRICE_NOTE]);
    const row = await db.getFirstAsync<{ amount: number; conditions: string }>('SELECT amount, conditions FROM listing_prices WHERE id = ?', ['p1']);
    expect(row).toEqual({ amount: 1800, conditions: ADMIN_ESTIMATE_NOTE });
    expect((await getBusinessPrices('b1'))[0].verified).toBe(false);
  });

  it('marks prices verified, adds and removes them', async () => {
    const [room, lesson] = await getBusinessPrices('b1');
    await updatePrice({ ...room, verified: true });
    await updatePrice({ ...lesson, amount: 900, verified: true });
    await addListingPrice('b1', { title: 'Day use', amount: 150, unit: 'per person', verified: true });
    let prices = await getBusinessPrices('b1');
    expect(prices.filter(p => p.verified)).toHaveLength(4);
    expect(prices.find(p => p.title === 'Surf lesson')!.amount).toBe(900);
    await removePrice(prices.find(p => p.title === 'Day use')!);
    await removePrice(prices.find(p => p.kind === 'product')!);
    prices = await getBusinessPrices('b1');
    expect(prices.map(p => p.title)).toEqual(['Fan room', 'Surf lesson']);
  });

  it('rejects bad amounts', async () => {
    expect(validatePrice({ title: 'x', amount: '-5' })).toMatch(/valid amount/);
    expect(validatePrice({ title: ' ', amount: 5 })).toMatch(/name/);
    expect(validatePrice({ title: 'Room', amount: '₱1,500' })).toBeNull();
    const [room] = await getBusinessPrices('b1');
    await expect(updatePrice({ ...room, amount: NaN })).rejects.toThrow();
  });

  it('moves a business pin', async () => {
    await setBusinessPin('b1', { lat: 6.92435, lng: 126.2809 });
    expect(await getBusinessPin('b1')).toEqual({ lat: 6.92435, lng: 126.2809 });
    await setBusinessPin('b1', null);
    expect(await getBusinessPin('b1')).toBeNull();
  });
});

describe('map places', () => {
  it('shows tourist spots and verified businesses with icons, prices and groups', async () => {
    const places = await loadMapPlaces();
    expect(places.map(p => p.name)).toEqual(['Sleeping Dinosaur', 'Sunrise Resort']); // pending business hidden
    const [spot, resort] = places;
    expect(spot).toMatchObject({ kind: 'destination', group: 'spots', icon: '🌳', info: 'Entrance ₱10 / person · verified' });
    expect(resort).toMatchObject({ kind: 'business', group: 'stay', icon: '🏨', minor: true });
    expect(resort.info).toMatch(/^From ₱1,500/);
    expect(filterPlaces(places, 'stay').map(p => p.name)).toEqual(['Sunrise Resort']);
    expect(filterPlaces(places, 'all')).toHaveLength(2);
  });
});
