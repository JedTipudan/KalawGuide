import { buildFreeMapHtml } from './mapHtml';
import { buildGoogleMapHtml, buildMapTilerHtml } from './realMapHtml';

const theme = { primary: '#0E7490', surface: '#fff', text: '#111', dark: false };
const markers = [
  { id: 'd1', name: 'Sleeping "Dino" <b>', lat: 6.89025, lng: 126.1802, subtitle: 'Nature · Mamali', info: 'Entrance ₱10 / person · verified', icon: '🌳', color: '#15803D' },
  { id: 'b1', name: 'Sunrise Resort', lat: 6.92, lng: 126.28, info: 'From ₱1,500 / room / night', icon: '🏨', minor: true },
];
const scripts = (html: string) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

describe('map pins', () => {
  it.each([
    ['keyless', buildFreeMapHtml(markers, theme)],
    ['MapTiler', buildMapTilerHtml(markers, theme, undefined, { key: 'k' })],
    ['Google', buildGoogleMapHtml(markers, theme, undefined, 'k')],
  ])('%s page: valid JavaScript with labelled icon pins, prices and directions', (_name, html) => {
    for (const js of scripts(html)) expect(() => new Function(js)).not.toThrow();
    expect(html).toContain('function popupHtml');
    expect(html).toContain('Directions ↗');
    expect(html).toContain('google.com/maps/dir/?api=1&destination=');
    expect(html).toContain('.kg-label');
    expect(html).not.toContain('<b>"');
  });

  it('the keyless map labels every pin and hides business labels until zoomed in', () => {
    const html = buildFreeMapHtml(markers, theme);
    expect(html).toContain("bindTooltip(escHtml(m.name),{permanent:true");
    expect(html).toContain(".z-mid .kg-label.minor{display:none}");
  });

  it('popups escape names so data cannot inject markup', () => {
    const helpers = buildFreeMapHtml([], theme).match(/function escHtml[\s\S]*?function pinHtml/)![0].replace(/function pinHtml$/, '');
    const popupHtml = new Function('focusId', `${helpers}; return popupHtml;`)(null);
    const out = popupHtml(markers[0]);
    expect(out).toContain('Sleeping &quot;Dino&quot; &lt;b&gt;');
    expect(out).toContain('Entrance ₱10 / person · verified');
    expect(out).toContain('data-id="d1"');
  });
});
