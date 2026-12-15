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
 * Extracts a clean municipality/city label from a destination's location string.
 * Examples:
 *  - "Dahican, Mati City" -> "Mati City"
 *  - "Mati City, Davao Oriental" -> "Mati City"
 *  - "San Isidro, Davao Oriental" -> "San Isidro"
 */
export function extractLocationArea(location: string): string {
  const parts = location
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  if (/davao oriental/i.test(last)) {
    return parts[parts.length - 2];
  }
  return last;
}

export function extractCategories(destinations: FilterableDestination[]): string[] {
  const set = new Set<string>();
  for (const d of destinations) {
    const name = d.categoryName?.trim();
    if (name) set.add(name);
  }
  return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function extractLocations(destinations: FilterableDestination[]): string[] {
  const set = new Set<string>();
  for (const d of destinations) {
    const area = extractLocationArea(d.location);
    if (area) set.add(area);
  }
  return ['All Locations', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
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
      activeLocation.toLowerCase() !== 'all locations'
  );
  const normActiveLoc = activeLocation.toLowerCase();

  return destinations.filter(d => {
    if (q) {
      const haystack = `${d.name} ${d.location} ${d.description} ${d.categoryName ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filterByCategory) {
      const destCat = normalizeCategory(d.categoryName ?? '');
      if (destCat !== normActiveCat) return false;
    }

    if (filterByLocation) {
      if (!d.location.toLowerCase().includes(normActiveLoc)) return false;
    }

    return true;
  });
}
