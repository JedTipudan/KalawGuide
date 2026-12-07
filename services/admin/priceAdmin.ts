import { getDatabase } from '../../database/migrations/init';
import { generateId, now } from '../../utils/helpers';
import type { LatLng } from '../../utils/coordinates';

/**
 * Admin editing of every price a tourist sees for a business: published listing prices,
 * services and products. Changes are live at once (no owner approval needed), and each one
 * is labelled verified or estimate exactly like the tourist pages and Kalaw Assistance show it.
 *
 * Listing prices have no "verified" column: a price is an estimate when its `conditions` starts with
 * "Sample price" (see features/assistant/knowledge.ts). An admin-edited estimate gets its own note,
 * so the demo-content refresh (which only touches rows still carrying SAMPLE_PRICE_NOTE) never
 * overwrites what the admin typed.
 */

export const ADMIN_ESTIMATE_NOTE = 'Sample price (estimate) set by a KalawGuide admin. Confirm with the business.';

export type PriceKind = 'listing' | 'service' | 'product';

export interface AdminPrice {
  kind: PriceKind;
  id: string;
  title: string;
  amount: number;
  unit: string;
  verified: boolean;
}

export async function getBusinessPrices(businessId: string): Promise<AdminPrice[]> {
  const db = await getDatabase();
  const [listing, services, products] = await Promise.all([
    db.getAllAsync<{ id: string; title: string; amount: number; unit: string; conditions: string | null }>(
      'SELECT id, title, amount, unit, conditions FROM listing_prices WHERE business_id = ? AND is_active = 1 ORDER BY amount', [businessId]),
    db.getAllAsync<{ id: string; name: string; price: number; duration: string | null; price_verified: number }>(
      'SELECT id, name, price, duration, price_verified FROM business_services WHERE business_id = ? AND is_available = 1 ORDER BY price', [businessId]),
    db.getAllAsync<{ id: string; name: string; price: number; price_verified: number }>(
      'SELECT id, name, price, price_verified FROM business_products WHERE business_id = ? AND is_available = 1 ORDER BY price', [businessId]),
  ]);
  return [
    ...listing.map(r => ({ kind: 'listing' as const, id: r.id, title: r.title, amount: r.amount, unit: r.unit, verified: !(r.conditions ?? '').startsWith('Sample price') })),
    ...services.map(r => ({ kind: 'service' as const, id: r.id, title: r.name, amount: r.price, unit: r.duration ?? 'per service', verified: r.price_verified === 1 })),
    ...products.map(r => ({ kind: 'product' as const, id: r.id, title: r.name, amount: r.price, unit: 'per item', verified: r.price_verified === 1 })),
  ];
}

export function validatePrice(p: { title: string; amount: number | string }): string | null {
  if (!String(p.title).trim()) return 'Enter a name for the price.';
  const n = typeof p.amount === 'number' ? p.amount : Number(String(p.amount).replace(/[₱,\s]/g, ''));
  if (!Number.isFinite(n) || n < 0) return 'Enter a valid amount (0 or more).';
  if (n > 1_000_000) return 'That amount looks too high. Check the number.';
  return null;
}

export const parseAmount = (v: string | number) => (typeof v === 'number' ? v : Number(String(v).replace(/[₱,\s]/g, '')));

export async function updatePrice(p: AdminPrice): Promise<void> {
  const err = validatePrice(p);
  if (err) throw new Error(err);
  const db = await getDatabase();
  const ts = now();
  if (p.kind === 'listing') {
    await db.runAsync(
      'UPDATE listing_prices SET title = ?, amount = ?, unit = ?, conditions = ?, updated_at = ? WHERE id = ?',
      [p.title.trim(), p.amount, p.unit.trim() || 'per person', p.verified ? null : ADMIN_ESTIMATE_NOTE, ts, p.id]
    );
  } else if (p.kind === 'service') {
    await db.runAsync(
      'UPDATE business_services SET name = ?, price = ?, duration = ?, price_verified = ?, updated_at = ? WHERE id = ?',
      [p.title.trim(), p.amount, p.unit.trim() || null, p.verified ? 1 : 0, ts, p.id]
    );
  } else {
    await db.runAsync(
      'UPDATE business_products SET name = ?, price = ?, price_verified = ?, updated_at = ? WHERE id = ?',
      [p.title.trim(), p.amount, p.verified ? 1 : 0, ts, p.id]
    );
  }
}

export async function addListingPrice(businessId: string, p: { title: string; amount: number; unit: string; verified: boolean }): Promise<string> {
  const err = validatePrice(p);
  if (err) throw new Error(err);
  const db = await getDatabase();
  const id = generateId();
  const ts = now();
  await db.runAsync(
    `INSERT INTO listing_prices (id, business_id, title, amount, unit, category, description, conditions, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'entrance_fee', NULL, ?, 1, ?, ?)`,
    [id, businessId, p.title.trim(), p.amount, p.unit.trim() || 'per person', p.verified ? null : ADMIN_ESTIMATE_NOTE, ts, ts]
  );
  return id;
}

/** Listing prices are hidden (kept for history); services and products are marked unavailable. */
export async function removePrice(p: Pick<AdminPrice, 'kind' | 'id'>): Promise<void> {
  const db = await getDatabase();
  const ts = now();
  if (p.kind === 'listing') await db.runAsync('UPDATE listing_prices SET is_active = 0, updated_at = ? WHERE id = ?', [ts, p.id]);
  else if (p.kind === 'service') await db.runAsync('UPDATE business_services SET is_available = 0, updated_at = ? WHERE id = ?', [ts, p.id]);
  else await db.runAsync('UPDATE business_products SET is_available = 0, updated_at = ? WHERE id = ?', [ts, p.id]);
}

export async function setBusinessPin(businessId: string, pin: LatLng | null): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE businesses SET latitude = ?, longitude = ?, updated_at = ? WHERE id = ?',
    [pin?.lat ?? null, pin?.lng ?? null, now(), businessId]);
}

export async function getBusinessPin(businessId: string): Promise<LatLng | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<{ latitude: number | null; longitude: number | null }>(
    'SELECT latitude, longitude FROM businesses WHERE id = ?', [businessId]);
  return r && r.latitude !== null && r.longitude !== null ? { lat: r.latitude, lng: r.longitude } : null;
}
