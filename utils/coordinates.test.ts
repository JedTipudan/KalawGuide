import { directionsUrl, isShortMapsLink, nearDavaoOriental, parseCoordinates } from './coordinates';

describe('parseCoordinates', () => {
  it('reads coordinates copied from Google Maps', () => {
    expect(parseCoordinates('6.89025, 126.18020')).toEqual({ lat: 6.89025, lng: 126.1802 });
    expect(parseCoordinates('  (6.9243 126.2809) ')).toEqual({ lat: 6.9243, lng: 126.2809 });
  });

  it('reads Google Maps links, preferring the place over the view centre', () => {
    expect(parseCoordinates('https://www.google.com/maps/place/Dahican+Beach/@6.9200,126.2700,14z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d6.92435!4d126.2809'))
      .toEqual({ lat: 6.92435, lng: 126.2809 });
    expect(parseCoordinates('https://www.google.com/maps/@6.8902,126.1802,15z')).toEqual({ lat: 6.8902, lng: 126.1802 });
    expect(parseCoordinates('https://maps.google.com/?q=6.9568,126.2075')).toEqual({ lat: 6.9568, lng: 126.2075 });
    expect(parseCoordinates('https://www.google.com/maps/search/?api=1&query=6.94424%2C126.24834')).toEqual({ lat: 6.94424, lng: 126.24834 });
  });

  it('reads degrees, minutes and seconds', () => {
    const p = parseCoordinates('6°53\'24.9"N 126°10\'48.7"E')!;
    expect(p.lat).toBeCloseTo(6.890250, 5);
    expect(p.lng).toBeCloseTo(126.180194, 5);
  });

  it('rejects text that is not a position', () => {
    expect(parseCoordinates('Dahican Beach')).toBeNull();
    expect(parseCoordinates('200, 500')).toBeNull();
    expect(parseCoordinates('')).toBeNull();
  });

  it('spots short links, swapped or far-away pins, and builds directions links', () => {
    expect(isShortMapsLink('https://maps.app.goo.gl/AbCd123')).toBe(true);
    expect(nearDavaoOriental({ lat: 6.92, lng: 126.28 })).toBe(true);
    expect(nearDavaoOriental({ lat: 126.28, lng: 6.92 })).toBe(false);
    expect(directionsUrl({ lat: 6.9, lng: 126.2 })).toBe('https://www.google.com/maps/dir/?api=1&destination=6.9,126.2');
  });
});
