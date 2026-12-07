/**
 * Official bao-bao and tricycle fares for Mati City, bundled in the app so they work offline.
 *
 * 1. ROUTE_FARES: City Ordinance No. 527, Series of 2022 (amending Ordinance No. 67, s. 2011),
 *    "City Proper Fare Rate Matrix (Taripa)", City Mayor's Office, Tricycle Franchising & Regulation
 *    Division. Fare per passenger, one of four columns chosen by the pump price of fuel per liter.
 * 2. DISTANCE_TIERS: the per-kilometer fare tier table (base fare for the first 3 km, plus a rate per
 *    added km, chosen by fuel price). Used for trips that are not on the route list.
 *
 * Both were transcribed from photos of the printed documents. Update this file if the city issues a
 * new matrix; DEFAULT_FUEL_PRICE is the pump price the guide starts from (travelers can change it).
 */

export const ORDINANCE = 'City Ordinance No. 527, Series of 2022';
export const ISSUER = "City Mayor's Office, Tricycle Franchising & Regulation Division, City of Mati";
export const DISCOUNT_RATE = 0.2; // "Less 20% for Senior Citizen, PWD and Students"
export const POSTING_FINE = 500; // taripa must be posted inside the cab, ₱500 fine per violation

/** Gasoline pump price per liter the guide opens with. Keep this current. */
export const DEFAULT_FUEL_PRICE = 65;
export const DEFAULT_FUEL_PRICE_AS_OF = 'December 2026';

/** The ordinance's four fuel-price columns (₱ per liter, inclusive lower bound, exclusive upper bound). */
export const FUEL_COLUMNS = [
  { min: 40, max: 50, label: '₱40.00–49.99/L' },
  { min: 50, max: 70, label: '₱50.00–69.99/L' },
  { min: 70, max: 90, label: '₱70.00–89.99/L' },
  { min: 90, max: 100, label: '₱90.00–99.99/L' },
] as const;

export type Fares = readonly [number, number, number, number];

export interface Origin { id: string; name: string; short: string }

export const ORIGINS: Origin[] = [
  { id: 'madang', name: 'Madang Public Market / Mati Centennial Transport Terminal Complex', short: 'Madang Market / Terminal' },
  { id: 'poblacion', name: 'Mati Poblacion', short: 'Poblacion (city center)' },
  { id: 'badas', name: 'Badas', short: 'Badas' },
];

export interface RouteFare { origin: string; to: string; fares: Fares }

const r = (origin: string, to: string, fares: Fares): RouteFare => ({ origin, to, fares });

export const ROUTE_FARES: RouteFare[] = [
  r('madang', 'Bilawan 1&2, Tagawisan, Sudlon, Chan Vill., Lemente Vill., Poblacion, RRMCES/SPED, Sto. Niño, Mapantad, Lower Bliss, Lower & Upper Salazar, Magsaysay, Echavia, Daticor', [9, 12, 14, 15]),
  r('madang', 'Brgy. Hall Sainz, Upper Bliss, Capitol Hill, Matiao School Zone, Pahamotang, Sibala Vill., Interco Drive, DOPMC', [13, 15, 17, 18]),
  r('madang', 'Guingona, Interco Sto. Niño, Upper Capayas', [15, 18, 20, 21]),
  r('madang', 'Martinez Subd., DOrSU', [16, 19, 21, 22]),
  r('madang', 'Magay, Don Martin Marundan', [19, 22, 24, 25]),
  r('madang', 'Upper Tagawisan, Punta Gemelina, Camansi', [12, 15, 17, 18]),
  r('madang', 'Dahican Elem. School, Old Barangay Site', [20, 23, 25, 26]),
  r('madang', 'Dahican Beach', [25, 28, 30, 31]),
  r('madang', 'Maitum, Menzi, Barracks, NHA, NASA, DAR, SP, DepEd, LTO, Colegio de San Agustin', [18, 21, 23, 24]),
  r('madang', 'Badas Elem. School', [15, 18, 20, 21]),
  r('madang', 'Iris Beach', [20, 23, 25, 26]),
  r('madang', 'Basu Elem. School', [30, 33, 35, 36]),

  r('poblacion', 'Chan Vill., Lemente Vill., Clergy, Madang, MCTTC, Mapantad, Magsaysay, Echavia, Crossing Daticor', [9, 12, 14, 15]),
  r('poblacion', 'Sudlon, Brgy. Hall Sainz, Upper Bliss, Capitol Hill, Matiao School Zone, Lopez Subd., Pahamotang, Interco Drive, Sibala Vill., DOPMC', [10, 13, 15, 16]),
  r('poblacion', 'Bilawan 1&2, Tagawisan, Guingona, Interco Sto. Niño, Upper Capayas', [11, 14, 16, 17]),
  r('poblacion', 'Martinez Subd., DOrSU', [12, 15, 17, 18]),
  r('poblacion', 'Maitum, DAR, SP, DepEd, LTO, NHA, NASA, GSIS, Colegio de San Agustin', [14, 17, 19, 20]),
  r('poblacion', 'Dahican Elementary School', [15, 18, 20, 21]),
  r('poblacion', 'Magay, Don Martin Marundan', [17, 20, 22, 23]),
  r('poblacion', 'Dahican Beach', [18, 21, 23, 24]),
  r('poblacion', 'Badas Elementary School', [15, 18, 20, 21]),
  r('poblacion', 'Upper Tagawisan, Punta Gemelina, Camansi', [13, 17, 19, 20]),
  r('poblacion', 'Iris Beach', [22, 25, 27, 28]),
  r('poblacion', 'Basu Elementary School', [27, 30, 32, 33]),

  r('badas', 'Tagawisan', [9, 12, 14, 15]),
  r('badas', 'Madang Public Market / Terminal', [11, 13, 15, 16]),
  r('badas', 'Poblacion, Mapantad, Lower/Upper Bliss, Lower/Upper Salazar, Limatoc, Magsaysay, Echavia, Crossing Daticor', [14, 17, 19, 20]),
  r('badas', 'Matiao School Zone, Lopez Subd., Pahamotang, Interco Drive, Sibala Vill., DOPMC', [17, 20, 23, 24]),
  r('badas', 'Martinez Subd., DOrSU', [20, 23, 25, 26]),
  r('badas', 'Maitum, DAR, SP, DepEd, LTO, NHA, NASA, GSIS, Colegio de San Agustin', [25, 28, 30, 31]),
  r('badas', 'Magay, Don Martin Marundan', [21, 24, 26, 27]),
  r('badas', 'Dahican Elementary School', [35, 38, 40, 41]),
  r('badas', 'Dahican Beach', [45, 48, 50, 51]),
];

/** Per-kilometer tiers: base fare covers the first 3 km, then a rate for each added km. */
export const BASE_KM = 3;
export const DISTANCE_TIERS = [
  { tier: 1, min: 50, max: 60, base: 15, perKm: 2 },
  { tier: 2, min: 60, max: 80, base: 20, perKm: 3 },
  { tier: 3, min: 80, max: 90, base: 20, perKm: 4 },
  { tier: 4, min: 90, max: 100, base: 20, perKm: 5 },
  { tier: 5, min: 100, max: 125, base: 20, perKm: 6 },
  { tier: 6, min: 125, max: 150, base: 20, perKm: 7 },
  { tier: 7, min: 150, max: 175, base: 25, perKm: 8 },
  { tier: 8, min: 175, max: 200.01, base: 30, perKm: 9 },
] as const;

/** Index (0–3) of the ordinance column for a fuel price, or null when the matrix has no column for it. */
export function fuelColumn(fuelPrice: number): number | null {
  const i = FUEL_COLUMNS.findIndex(c => fuelPrice >= c.min && fuelPrice < c.max);
  return i === -1 ? null : i;
}

export function distanceTier(fuelPrice: number) {
  return DISTANCE_TIERS.find(t => fuelPrice >= t.min && fuelPrice < t.max) ?? null;
}

/** Fare with the 20% senior citizen / PWD / student discount, rounded to the centavo. */
export function discounted(fare: number): number {
  return Math.round(fare * (1 - DISCOUNT_RATE) * 100) / 100;
}

/** Distance estimate: base fare for the first 3 km, then the per-km rate for each added km or part of one. */
export function distanceFare(km: number, fuelPrice: number): { fare: number; base: number; addedKm: number; perKm: number; tier: number } | null {
  const t = distanceTier(fuelPrice);
  if (!t || !isFinite(km) || km <= 0) return null;
  const addedKm = Math.max(0, Math.ceil(km - BASE_KM - 1e-9));
  return { fare: t.base + addedKm * t.perKm, base: t.base, addedKm, perKm: t.perKm, tier: t.tier };
}

export function routesFrom(originId: string): RouteFare[] {
  return ROUTE_FARES.filter(f => f.origin === originId);
}

export const originName = (id: string) => ORIGINS.find(o => o.id === id)?.short ?? id;

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&]+/g, ' ').trim();

/** Routes whose destination list mentions the search text (e.g. "dahican beach", "dorsu"). */
export function searchRoutes(query: string, originId?: string): RouteFare[] {
  const q = norm(query);
  const list = originId ? routesFrom(originId) : ROUTE_FARES;
  if (!q) return list;
  return list.filter(f => norm(f.to).includes(q));
}

const GENERIC = new Set(['beach', 'park', 'campsite', 'island', 'city', 'mati', 'falls', 'the', 'of', 'and', '&', 'resort', 'museum', 'bay', 'public', 'market']);

/**
 * Official route fares that reach a tourist place, matched by its name: the full name first
 * ("Dahican Beach"), then its first distinctive word ("Menzi" for "Menzi Beach Park & Campsite").
 */
export function faresForPlace(placeName: string): RouteFare[] {
  const full = norm(placeName);
  const hasWord = (text: string, word: string) => ` ${norm(text)} `.includes(` ${word} `);
  const exact = ROUTE_FARES.filter(f => hasWord(f.to, full));
  if (exact.length) return exact;
  const word = full.split(' ').find(w => w.length > 2 && !GENERIC.has(w));
  return word ? ROUTE_FARES.filter(f => hasWord(f.to, word)) : [];
}

/**
 * Routes a chat message asks about: any listed place named in the text ("dahican beach", "dorsu"),
 * narrowed to one starting point when the text says "from <origin>". Places that are origins
 * themselves (Poblacion, Madang, Badas) only count as destinations after "to".
 */
export function routesMentionedIn(text: string): RouteFare[] {
  const t = ` ${norm(text)} `;
  const originWords: Record<string, string[]> = { madang: ['madang', 'terminal', 'public market', 'mcttc'], poblacion: ['poblacion', 'city proper', 'downtown'], badas: ['badas'] };
  const from = Object.entries(originWords).find(([, ws]) => ws.some(w => new RegExp(` from (the )?${w} `).test(t)))?.[0];
  const isOriginWord = (p: string) => Object.values(originWords).flat().some(w => p === w || p.startsWith(`${w} `));
  const hits = ROUTE_FARES.filter(f => f.to.split(/,\s*/).some(place => {
    const p = norm(place);
    if (p.length < 3) return false;
    if (isOriginWord(p)) return t.includes(` to ${p} `) || t.includes(` sa ${p} `);
    return t.includes(` ${p} `);
  }));
  return from ? hits.filter(f => f.origin === from) : hits;
}
