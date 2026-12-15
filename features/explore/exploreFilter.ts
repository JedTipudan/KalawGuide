export interface FilterableDestination {
  id: string;
  name: string;
  description: string;
  location: string;
  categoryName?: string | null;
}

export interface ExploreFilterState {
  search: string;
  category: string;
  location: string;
}

export const ALL_MATI_LOCATION = 'All Mati City';

const CATEGORY_ALIASES: Record<string, string> = {
  beaches: 'beach',
  culture: 'cultural',
  mountains: 'adventure',
  waterfalls: 'nature',
};

function normalizeCategory(value: string): string {
  const lower = value.trim().toLowerCase();
  return CATEGORY_ALIASES[lower] ?? lower;
}

/**
 * Returns true only for destinations located in Mati City, Davao Oriental.
 * Excludes other municipalities such as Cateel, Lupon, San Isidro, and Governor Generoso.
 */
export function isInMatiCity(location: string): boolean {
  return /\bmati\b/i.test(location);
}

export function filterMatiOnlyDestinations<T extends FilterableDestination>(destinations: T[]): T[] {
  return destinations.filter(d => isInMatiCity(d.location));
}

/**
 * Extracts a clean Mati City barangay/area label from a Mati City location string.
 * Returns '' for locations outside Mati City.
 * Examples:
 *  - "Dahican, Mati City" -> "Dahican"
 *  - "Mamali, Mati City" -> "Mamali"
 *  - "Pujada Bay, Mati City" -> "Pujada Bay"
 *  - "Mati City, Davao Oriental" -> "Mati City Proper"
 *  - "Cateel, Davao Oriental" -> ""
 */
export function extractLocationArea(location: string): string {
  if (!isInMatiCity(location)) return '';
  const parts = location
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';

  const nonCityParts = parts.filter(
    p => !/^mati(\s+city)?$/i.test(p) && !/^davao\s+oriental$/i.test(p)
  );
  if (nonCityParts.length > 0) {
    return nonCityParts[0];
  }
  return 'Mati City Proper';
}

export function extractCategories(destinations: FilterableDestination[]): string[] {
  const set = new Set<string>();
  for (const d of filterMatiOnlyDestinations(destinations)) {
    const name = d.categoryName?.trim();
    if (name) set.add(name);
  }
  return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function extractLocations(destinations: FilterableDestination[]): string[] {
  const set = new Set<string>();
  for (const d of filterMatiOnlyDestinations(destinations)) {
    const area = extractLocationArea(d.location);
    if (area) set.add(area);
  }
  return [ALL_MATI_LOCATION, ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function filterDestinations<T extends FilterableDestination>(
  destinations: T[],
  state: ExploreFilterState
): T[] {
  const q = state.search.trim().toLowerCase();
  const activeCategory = state.category.trim();
  const filterByCategory = Boolean(activeCategory && activeCategory.toLowerCase() !== 'all');
  const normActiveCat = normalizeCategory(activeCategory);

  const activeLocation = state.location.trim();
  const filterByLocation = Boolean(
    activeLocation &&
      activeLocation.toLowerCase() !== 'all' &&
      activeLocation.toLowerCase() !== 'all locations' &&
      activeLocation.toLowerCase() !== ALL_MATI_LOCATION.toLowerCase()
  );
  const normActiveLoc = activeLocation.toLowerCase();

  return destinations.filter(d => {
    if (!isInMatiCity(d.location)) return false;

    if (q) {
      const haystack = `${d.name} ${d.location} ${d.description} ${d.categoryName ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filterByCategory) {
      const destCat = normalizeCategory(d.categoryName ?? '');
      if (destCat !== normActiveCat) return false;
    }

    if (filterByLocation) {
      const area = extractLocationArea(d.location).toLowerCase();
      if (area !== normActiveLoc && !d.location.toLowerCase().includes(normActiveLoc)) {
        return false;
      }
    }

    return true;
  });
}
