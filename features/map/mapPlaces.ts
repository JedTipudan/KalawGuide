import { getDatabase } from '../../database/migrations/init';
import { categoryEmoji } from '../../utils/categoryIcon';
import { feeLabel, fromPriceLabel, LOWEST_PRICE_SQL } from '../../utils/priceLabel';
import type { MapMarker } from '../../components/map/mapHtml';

/**
 * Everything the Map tab shows: tourist spots and verified businesses, each with its category
 * icon, a colour per group and its price, so a pin is never just an unlabelled dot.
 */

export type MapGroup = 'spots' | 'stay' | 'food' | 'tours' | 'transport' | 'other';

export interface MapPlace extends MapMarker {
  kind: 'destination' | 'business';
  group: MapGroup;
}

export const MAP_FILTERS: { id: MapGroup | 'all'; label: string; icon: string; color: string }[] = [
  { id: 'all', label: 'All', icon: '🗺', color: '#0E7490' },
  { id: 'spots', label: 'Tourist spots', icon: '📍', color: '#0E7490' },
  { id: 'stay', label: 'Stay', icon: '🏨', color: '#7C3AED' },
  { id: 'food', label: 'Food', icon: '🍽', color: '#EA580C' },
  { id: 'tours', label: 'Tours', icon: '⛵', color: '#0284C7' },
  { id: 'transport', label: 'Transport', icon: '🚌', color: '#475569' },
];

const BUSINESS_GROUP: Record<string, { group: MapGroup; icon: string }> = {
  accommodation: { group: 'stay', icon: '🏨' },
  restaurant: { group: 'food', icon: '🍽' },
  tour_operator: { group: 'tours', icon: '⛵' },
  activity: { group: 'tours', icon: '🏄' },
  transport: { group: 'transport', icon: '🚌' },
  retail: { group: 'other', icon: '🛍' },
};

const colorOf = (g: MapGroup) => MAP_FILTERS.find(f => f.id === g)?.color ?? '#475569';

/** Category colours for tourist spots, so a beach and a waterfall look different at a glance. */
const SPOT_COLORS: Record<string, string> = {
  beach: '#0E7490', nature: '#15803D', cultural: '#B45309', adventure: '#BE123C', food: '#EA580C',
};

export async function loadMapPlaces(): Promise<MapPlace[]> {
  const db = await getDatabase();
  const [dests, biz] = await Promise.all([
    db.getAllAsync<{
      id: string; name: string; location: string; latitude: number; longitude: number;
      estimated_fee: number | null; fee_verified: number; cat_name: string | null; cat_icon: string | null;
    }>(
      `SELECT d.id, d.name, d.location, d.latitude, d.longitude, d.estimated_fee, d.fee_verified,
              c.name AS cat_name, c.icon AS cat_icon
       FROM destinations d LEFT JOIN destination_categories c ON c.id = d.category_id
       WHERE d.is_active = 1 AND d.latitude IS NOT NULL AND d.longitude IS NOT NULL ORDER BY d.name`,
    ),
    db.getAllAsync<{
      id: string; name: string; category: string; address: string; latitude: number; longitude: number;
      min_price: number | null; min_unit: string | null;
    }>(
      `SELECT b.id, b.name, b.category, b.address, b.latitude, b.longitude, ${LOWEST_PRICE_SQL}
       FROM businesses b
       WHERE b.verification_status = 'approved' AND b.is_active = 1 AND b.latitude IS NOT NULL AND b.longitude IS NOT NULL
       ORDER BY b.name`,
    ),
  ]);

  return [
    ...dests.map(d => ({
      kind: 'destination' as const,
      group: 'spots' as const,
      id: d.id, name: d.name, lat: d.latitude, lng: d.longitude,
      subtitle: [d.cat_name, d.location].filter(Boolean).join(' · '),
      info: feeLabel(d.estimated_fee, d.fee_verified),
      icon: categoryEmoji(d.cat_icon),
      color: SPOT_COLORS[(d.cat_name ?? '').toLowerCase()] ?? colorOf('spots'),
    })),
    ...biz.map(b => {
      const g = BUSINESS_GROUP[b.category] ?? { group: 'other' as const, icon: '🏪' };
      return {
        kind: 'business' as const,
        group: g.group,
        id: b.id, name: b.name, lat: b.latitude, lng: b.longitude,
        subtitle: `✅ Verified business · ${b.address}`,
        info: fromPriceLabel(b.min_price, b.min_unit),
        icon: g.icon,
        color: colorOf(g.group),
        minor: true,
      };
    }),
  ];
}

export function filterPlaces(places: MapPlace[], filter: MapGroup | 'all'): MapPlace[] {
  return filter === 'all' ? places : places.filter(p => p.group === filter);
}
