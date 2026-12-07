import {
  discounted, distanceFare, routesMentionedIn, faresForPlace, fuelColumn, ROUTE_FARES, routesFrom, searchRoutes,
} from './fareMatrix';

describe('Mati tricycle fare matrix (Ordinance 527, s. 2022)', () => {
  it('picks the fuel column by pump price', () => {
    expect(fuelColumn(45)).toBe(0);
    expect(fuelColumn(50)).toBe(1);
    expect(fuelColumn(69.99)).toBe(1);
    expect(fuelColumn(70)).toBe(2);
    expect(fuelColumn(99.99)).toBe(3);
    expect(fuelColumn(100)).toBeNull();
    expect(fuelColumn(39)).toBeNull();
  });

  it('has every route from the three origins, fares rising with fuel price', () => {
    expect(routesFrom('madang')).toHaveLength(12);
    expect(routesFrom('poblacion')).toHaveLength(12);
    expect(routesFrom('badas')).toHaveLength(9);
    for (const f of ROUTE_FARES) {
      for (let i = 1; i < 4; i++) expect(f.fares[i]).toBeGreaterThan(f.fares[i - 1]);
    }
  });

  it('Dahican Beach fares match the posted matrix', () => {
    const dahican = faresForPlace('Dahican Beach');
    expect(dahican.map(f => [f.origin, f.fares[2]])).toEqual([['madang', 30], ['poblacion', 23], ['badas', 50]]);
  });

  it('matches a place by its distinctive word, and finds nothing for unlisted places', () => {
    expect(faresForPlace('Menzi Beach Park & Campsite').map(f => f.origin)).toEqual(['madang']);
    expect(faresForPlace('Pujada Bay')).toEqual([]);
    expect(faresForPlace('Mati City Public Market')).toEqual([]);
  });

  it('searches route names without accents or case', () => {
    expect(searchRoutes('sto nino', 'madang')).toHaveLength(2);
    expect(searchRoutes('DORSU')).toHaveLength(3);
  });

  it('gives the 20% senior / PWD / student discount', () => {
    expect(discounted(30)).toBe(24);
    expect(discounted(23)).toBe(18.4);
  });

  it('estimates by distance: base for 3 km, then each added km or part of one', () => {
    expect(distanceFare(2, 65)).toMatchObject({ fare: 20, addedKm: 0, tier: 2 });
    expect(distanceFare(3, 65)).toMatchObject({ fare: 20, addedKm: 0 });
    expect(distanceFare(5.2, 65)).toMatchObject({ fare: 20 + 3 * 3, addedKm: 3 });
    expect(distanceFare(10, 55)).toMatchObject({ fare: 15 + 7 * 2, tier: 1 });
    expect(distanceFare(4, 200)).toMatchObject({ fare: 39, tier: 8 });
    expect(distanceFare(4, 45)).toBeNull();
    expect(distanceFare(0, 65)).toBeNull();
  });
});

describe('routesMentionedIn', () => {
  it('finds the routes a question names, from any origin', () => {
    expect(routesMentionedIn('How much is the tricycle to Dahican Beach?').map(f => f.origin)).toEqual(['madang', 'poblacion', 'badas']);
    expect(routesMentionedIn('tricycle from poblacion to dahican beach').map(f => f.fares[0])).toEqual([18]);
    expect(routesMentionedIn('fare to DOrSU from Badas').map(f => f.fares[0])).toEqual([20]);
    expect(routesMentionedIn('how much is a tricycle ride')).toEqual([]);
  });
});
