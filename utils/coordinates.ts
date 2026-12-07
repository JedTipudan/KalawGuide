/**
 * Map pins: turn what an admin pastes into an exact latitude/longitude.
 *
 * Accepts
 *  • plain coordinates:          "6.89025, 126.18020"  (copied from Google Maps: right-click the spot → click the numbers)
 *  • a Google Maps link:         ".../maps/place/.../@6.8902,126.1802,15z/...", "...!3d6.8902!4d126.1802", "?q=6.89,126.18",
 *                                "?ll=", "?query=", "?destination="
 *  • degrees-minutes-seconds:    6°53'24.9"N 126°10'48.7"E
 * Short links (maps.app.goo.gl/…) hide the position, so they can't be read; the admin is told to
 * open the link and copy the coordinates instead.
 */

export interface LatLng { lat: number; lng: number }

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: round(lat), lng: round(lng) };
}

/** 6 decimals ≈ 10 cm: more than enough for a pin. */
const round = (n: number) => Math.round(n * 1e6) / 1e6;

function dms(text: string): LatLng | null {
  const part = '(\\d{1,3})\\s*°\\s*(?:(\\d{1,2}(?:\\.\\d+)?)\\s*[\'′]\\s*)?(?:(\\d{1,2}(?:\\.\\d+)?)\\s*["″]\\s*)?([NSEW])';
  const m = new RegExp(`${part}[\\s,]+${part}`, 'i').exec(text);
  if (!m) return null;
  const toDeg = (d: string, mi?: string, s?: string, h?: string) => {
    const v = Number(d) + Number(mi ?? 0) / 60 + Number(s ?? 0) / 3600;
    return /[SW]/i.test(h ?? '') ? -v : v;
  };
  const a = { v: toDeg(m[1], m[2], m[3], m[4]), h: m[4].toUpperCase() };
  const b = { v: toDeg(m[5], m[6], m[7], m[8]), h: m[8].toUpperCase() };
  return /[NS]/.test(a.h) ? valid(a.v, b.v) : valid(b.v, a.v);
}

export function parseCoordinates(input: string): LatLng | null {
  const text = decodeURIComponent(input.trim().replace(/\+/g, ' '));
  if (!text) return null;

  // Google "data" part: !3d<lat>!4d<lng> is the place itself (more exact than the @ view centre).
  const data = new RegExp(`!3d${NUM}!4d${NUM}`).exec(text);
  if (data) return valid(Number(data[1]), Number(data[2]));

  const param = new RegExp(`[?&](?:q|ll|query|destination|center|sll)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`).exec(text);
  if (param) return valid(Number(param[1]), Number(param[2]));

  const at = new RegExp(`@${NUM},${NUM}`).exec(text);
  if (at) return valid(Number(at[1]), Number(at[2]));

  const deg = dms(text);
  if (deg) return deg;

  const pair = new RegExp(`^\\(?\\s*${NUM}\\s*[,\\s]\\s*${NUM}\\s*\\)?$`).exec(text);
  if (pair) return valid(Number(pair[1]), Number(pair[2]));
  return null;
}

/** A short Google link that can't be read without opening it. */
export const isShortMapsLink = (text: string) => /\b(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(text);

/** Davao Oriental, with a margin: a pin outside this is almost surely a mistake (e.g. lat/lng swapped). */
export function nearDavaoOriental(p: LatLng): boolean {
  return p.lat >= 5.9 && p.lat <= 8.2 && p.lng >= 125.6 && p.lng <= 126.8;
}

export const googleMapsUrl = (p: LatLng) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const directionsUrl = (p: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
