import { correctNames, editDistance, lastNamedPlace, understandQuery } from './understand';
import { classifyIntent } from './intent';

const NAMES = [
  'Dahican Beach', 'Sleeping Dinosaur', 'Pujada Bay', 'Mount Hamiguitan Range', 'Mati Baywalk',
  "Sheepy's Surfside Beach Resort", 'Baywalk Grill & Kinilaw (demo)',
];
const known = { destinations: NAMES.slice(0, 5), businesses: NAMES.slice(5) };

describe('typo-tolerant place names', () => {
  it('measures typos, including swapped letters', () => {
    expect(editDistance('dahikan', 'dahican')).toBe(1);
    expect(editDistance('dinosuar', 'dinosaur')).toBe(1);
    expect(editDistance('hamiguitan', 'hamiguitan')).toBe(0);
    expect(editDistance('abc', 'xyzxyz')).toBeGreaterThan(2);
  });

  it('fixes misspelled names to the ones KalawGuide uses', () => {
    expect(correctNames('how much is dahikan beach?', NAMES)).toBe('how much is dahican beach?');
    expect(correctNames('tell me about sleeping dinosour', NAMES)).toBe('tell me about sleeping dinosaur');
    expect(correctNames('Hamiguittan hike', NAMES)).toBe('hamiguitan hike');
  });

  it('leaves ordinary words alone', () => {
    expect(correctNames('what are the cheapest places to stay', NAMES)).toBe('what are the cheapest places to stay');
    expect(correctNames('help me with math homework', NAMES)).toBe('help me with math homework');
  });
});

describe('follow-up questions', () => {
  const history = [
    { content: 'Tell me about Dahikan' },
    { content: '**Dahican Beach** is a 7 km white-sand beach…' },
  ];

  it('finds the last place the chat talked about', () => {
    expect(lastNamedPlace(history, NAMES)).toBe('Dahican Beach');
    expect(lastNamedPlace([], NAMES)).toBeUndefined();
  });

  it('ties "it" / "there" / Bisaya "didto" to that place', () => {
    expect(understandQuery('How much is the entrance fee there?', NAMES, history)).toMatch(/— Dahican Beach$/);
    expect(understandQuery('pila ang bayad didto?', NAMES, history)).toMatch(/— Dahican Beach$/);
    expect(understandQuery('what about food?', NAMES, history)).toMatch(/— Dahican Beach$/);
  });

  it('does not change a question that already names a place, or a new topic', () => {
    expect(understandQuery('How do I get to Pujada Bay?', NAMES, history)).toBe('How do I get to Pujada Bay?');
    expect(understandQuery('Recommend a resort with a pool', NAMES, history)).toBe('Recommend a resort with a pool');
  });
});

describe('Filipino and Bisaya questions', () => {
  it.each([
    ['Pila ang gasto sa Dahican?', 'travel_budget'],
    ['Magkano ang pamasahe papuntang Mati?', 'travel_budget'],
    ['Asa nindot mag-swimming?', 'activity_search'],
    ['Unsaon pag-adto sa Pujada Bay?', 'transportation'],
    ['Asa lami mokaon og kinilaw?', 'food_recommendation'],
    ['Asa ko pwede matulog ugma?', 'accommodation'],
    ['Tabang! Naaksidente mi', 'emergency_information'],
  ])('%s → %s', (q, intent) => {
    expect(classifyIntent(q, known)).toBe(intent);
  });
});
