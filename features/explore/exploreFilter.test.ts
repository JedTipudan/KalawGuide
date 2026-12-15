import {
  extractCategories,
  extractLocationArea,
  extractLocations,
  filterDestinations,
  FilterableDestination,
} from './exploreFilter';

const SAMPLE: FilterableDestination[] = [
  { id: '1', name: 'Dahican Beach', description: 'White-sand surfing beach', location: 'Dahican, Mati City', categoryName: 'Beach' },
  { id: '2', name: 'Cape San Agustin', description: 'Scenic ocean cape', location: 'Governor Generoso, Davao Oriental', categoryName: 'Nature' },
  { id: '3', name: 'Mount Hamiguitan', description: 'UNESCO pygmy forest', location: 'San Isidro, Davao Oriental', categoryName: 'Adventure' },
  { id: '4', name: 'Subangan Museum', description: 'Provincial cultural museum', location: 'Mati City, Davao Oriental', categoryName: 'Cultural' },
  { id: '5', name: 'Aliwagwag Falls', description: 'Cascading waterfalls', location: 'Cateel, Davao Oriental', categoryName: 'Nature' },
];

describe('exploreFilter', () => {
  it('extracts sorted unique categories and location areas', () => {
    expect(extractCategories(SAMPLE)).toEqual(['All', 'Adventure', 'Beach', 'Cultural', 'Nature']);
    expect(extractLocationArea('Dahican, Mati City')).toBe('Mati City');
    expect(extractLocationArea('Mati City, Davao Oriental')).toBe('Mati City');
    expect(extractLocations(SAMPLE)).toEqual([
      'All Locations',
      'Cateel',
      'Governor Generoso',
      'Mati City',
      'San Isidro',
    ]);
  });

  it('filters by category name and supports plural/alias params', () => {
    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Nature', location: 'All Locations' }).map(d => d.id)
    ).toEqual(['2', '5']);

    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Beaches', location: 'All Locations' }).map(d => d.id)
    ).toEqual(['1']);

    expect(
      filterDestinations(SAMPLE, { search: '', category: 'Culture', location: 'All Locations' }).map(d => d.id)
    ).toEqual(['4']);
  });

  it('filters by location and search together', () => {
    expect(
      filterDestinations(SAMPLE, { search: '', category: 'All', location: 'Mati City' }).map(d => d.id)
    ).toEqual(['1', '4']);

    expect(
      filterDestinations(SAMPLE, { search: 'surf', category: 'Beach', location: 'Mati City' }).map(d => d.id)
    ).toEqual(['1']);

    expect(
      filterDestinations(SAMPLE, { search: 'museum', category: 'Beach', location: 'Mati City' })
    ).toEqual([]);
  });
});
