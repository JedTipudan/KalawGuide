import { matchDestination } from './budgetParser';

/**
 * Query understanding, before intent and retrieval. It runs on the device, so it works offline.
 *  1. Spelling: "dahikan", "sleeping dinosour", "pujada bey" → the names KalawGuide uses.
 *  2. Follow-ups: "how much is it there?" after talking about Dahican Beach → about Dahican Beach.
 * The rewritten text is only used to look things up; the user's own words still go to the guard
 * and to the cloud model.
 */

/** Words in place names that are too common to identify a place by themselves. */
const GENERIC = new Set([
  'beach', 'mount', 'range', 'falls', 'island', 'islands', 'city', 'market', 'public', 'river', 'park',
  'cape', 'point', 'resort', 'hotel', 'house', 'store', 'restaurant', 'grill', 'cafe', 'travel', 'tours',
  'hopping', 'mati', 'davao', 'oriental', 'inn', 'lodge', 'center', 'centre',
]);

/** Optimal string alignment distance (Levenshtein + adjacent swaps), stopping early past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

/** How many typos a word of this length may have and still count as the same word. */
const allowedTypos = (len: number) => (len >= 8 ? 2 : len >= 5 ? 1 : 0);

/** Replace misspelled words of known place/business names with the correct spelling. */
export function correctNames(text: string, names: string[]): string {
  const vocab = new Map<string, string>();
  for (const name of names) {
    for (const w of name.toLowerCase().split(/[^a-zñ]+/)) {
      if (w.length >= 5 && !GENERIC.has(w)) vocab.set(w, w);
    }
  }
  if (!vocab.size) return text;
  return text.replace(/[A-Za-zÑñ]{5,}/g, word => {
    const w = word.toLowerCase();
    if (vocab.has(w) || GENERIC.has(w)) return word;
    let best: string | null = null;
    let bestDist = Infinity;
    for (const v of vocab.keys()) {
      if (v[0] !== w[0]) continue; // people rarely mistype the first letter; avoids odd matches
      const limit = allowedTypos(Math.min(v.length, w.length));
      if (!limit) continue;
      const dist = editDistance(w, v, limit);
      if (dist <= limit && dist < bestDist) { best = v; bestDist = dist; }
    }
    return best ?? word;
  });
}

// "it", "there", "that place" — and Filipino/Bisaya: doon, diyan, dun, didto, diha, adto, niana.
const REFERS_BACK = /\b(it|its|there|that|this|the place|that place|this place|doon|diyan|dyan|dun|didto|diha|adto|niana|ana|iyang|nito|niyan)\b/i;
const SHORT_FOLLOW_UP = /^(and|also|how about|what about|paano|unsa|unya|tapos|eh)\b/i;

/** The last place or business the conversation talked about, newest first. */
export function lastNamedPlace(history: { content: string }[], names: string[]): string | undefined {
  for (let i = history.length - 1; i >= 0; i--) {
    const found = matchDestination(correctNames(history[i].content, names), names);
    if (found) return found;
  }
  return undefined;
}

/**
 * The text the engine should look things up with: spelling fixed, and a follow-up question
 * tied to the place it refers to.
 */
export function understandQuery(query: string, names: string[], history: { content: string }[] = []): string {
  const corrected = correctNames(query, names);
  if (matchDestination(corrected, names)) return corrected;
  const words = corrected.trim().split(/\s+/).length;
  if (REFERS_BACK.test(corrected) || (SHORT_FOLLOW_UP.test(corrected.trim()) && words <= 6)) {
    const place = lastNamedPlace(history, names);
    if (place) return `${corrected} — ${place}`;
  }
  return corrected;
}
