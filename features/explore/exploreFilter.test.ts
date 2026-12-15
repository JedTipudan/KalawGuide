import {
  ALL_MATI_LOCATION,
  extractCategories,
  extractLocationArea,
  extractLocations,
  filterDestinations,
  FilterableDestination,
  isInMatiCity,
} from './exploreFilter';

const SAMPLE: FilterableDestination[] = [
  { id: '1', name: 'Dahican Beach', description: 'White-sand surfing beach', location: 'Dahican, Mati City', categoryName: 'Beach' },
  { id: '2', name: 'Cape San Agustin', description: 'Scenic ocean cape', location: 'Governor Generoso, Davao Oriental', categoryName: 'Nature' },
  { id: '3', name: 'Mount Hamiguitan', description: 'UNESCO pygmy forest', location: 'San Isidro, Davao Oriental', categoryName: 'Adventure' },
  { id: '4', name: 'Subangan Museum', description: 'Provincial cultural museum', location: 'Dahican, Mati City', categoryName: 'Cultural' },
  { id: '5', name: 'Aliwagwag Falls', description: 'Cascading waterfalls', location: 'Cateel, Davao Oriental', categoryName: 'Nature' },
  { id: '6', name: 'Sleeping Dinosaur', description: 'Headland viewing deck', location: 'Mamali, Mati City', categoryName: 'Nature' },
  { id: '7', name: 'Mati City Public Market', description: 'Central market', location: 'Mati City, Davao Oriental', categoryName: 'Food' },
  { id: '8', name: 'Pangyan Falls', description: 'Forest waterfall', location: 'Lupon, Davao Oriental', categoryName: 'Nature' },
];

describe('exploreFilter (Mati City only)', () => {
  it('excludes non-Mati City municipalities from locations, categories, and results', () => {
    expect(isInMatiCity('Dahican, Mati City')).toBe(true);
    expect(isInMatiCity('Mati City, Davao Oriental')).toBe(true);
    expect(isInMatiCity('Cateel, Davao Oriental')).toBe(false);
    expect(isInMatiCity('Governor Generoso, Davao Oriental')).toBe(false);
    expect(isInMatiCity('San Isidro, Davao Oriental')).toBe(false);
    expect(isInMatiCity('Lupon, Davao Oriental')).toBe(false);

    expect(extractLocationArea('Dahican, Mati City')).toBe('Dahican');
    expect(extractLocationArea('Mati City, Davao Oriental')).toBe('Mati City Proper');
    expect(extractLocationArea('Cateel, Davao Oriental')).toBe('');

    expect(extractLocations(SAMPLE)).toEqual([
      ALL_MATI_LOCATION,
      'Dahican',
      'Mamali',
      'Mati City Proper',
    ]);

    // Adventure only belonged to San Isidro, so it should not appear
    expect(extractCategories(SAMPLE)).toEqual(['All', 'Beach', 'Cultural', 'Food', 'Nature']);

    // Default filter returns ONLY Mati City destinations
    expect(
      filterDestinations(SAMPLE, { search: '', category: 'All', location: ALL_MATI_LOCATION }).map(d => d.id)
    ).toEqual(['1', '4', '6', '7']);
  });

  it('filters by category name and supports plural/alias params within Mati City', () => {
    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Nature', location: ALL_MATI_LOCATION }).map(d => d.id)
    ).toEqual(['6']);

    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Beaches', location: ALL_MATI_LOCATION }).map(d => d.id)
    ).toEqual(['1']);

    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Culture', location: ALL_MATI_LOCATION }).map(d => d.id)
    ).toEqual(['4']);
  });

  it('filters by Mati City area and search together', () => {
    expect(
      filterDestinations(SAMPLE, { search: '', category: 'All', location: 'Dahican' }).map(d => d.id)
    ).toEqual(['1', '4']);

    expect(
      filterDestinations(SAMPLE, { search: 'surf', category: 'Beach', location: 'Dahican' }).map(d => d.id)
    ).toEqual(['1']);

    expect(
      filterDestinations(SAMPLE, { search: '', category: 'All', location: 'Mati City Proper' }).map(d => d.id)
    ).toEqual(['7']);

    expect(
      filterDestinations(SAMPLE, { search: 'aliwagwag', category: 'All', location: ALL_MATI_LOCATION })
    ).toEqual([]);
  });
});
