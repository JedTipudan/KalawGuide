import type { AiFindings, Flag } from './verdict';

/** What the code knows about the document, for checks that don't rely on the AI's opinion. */
export interface DocFacts {
  /** Upload slot: business_permit, bir_certificate, ownership_proof, valid_id, other. */
  documentType: string;
  businessName: string;
  ownerName: string | null;
  /** Names the AI read on this business's OTHER documents (e.g. the permit), for the ID check. */
  namesOnOtherDocuments?: string[];
}

// Words that don't identify anyone: company suffixes, business kinds, titles, place words.
const NAME_NOISE = new Set([
  'inc', 'corp', 'corporation', 'co', 'company', 'ltd', 'llc', 'opc', 'enterprise', 'enterprises', 'trading',
  'resort', 'resorts', 'beach', 'hotel', 'inn', 'restaurant', 'grill', 'cafe', 'travel', 'tours', 'tour', 'and',
  'the', 'of', 'de', 'del', 'dela', 'la', 'los', 'san', 'sta', 'santa', 'mr', 'mrs', 'ms', 'jr', 'sr', 'ii', 'iii',
  'mati', 'city', 'davao', 'oriental', 'philippines', 'demo',
]);

const nameTokens = (name: string) =>
  name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !NAME_NOISE.has(t));

/** Do any of `names` share a distinctive word with any of `references`? */
export function namesOverlap(names: string[], references: (string | null | undefined)[]): boolean {
  const ref = new Set(references.filter((r): r is string => !!r).flatMap(nameTokens));
  return names.some(n => nameTokens(n).some(t => ref.has(t)));
}

const parseDate = (d: string | null) => {
  if (!d) return null;
  const t = Date.parse(d);
  return Number.isNaN(t) ? null : t;
};

/**
 * Checks done in code on what the AI read. They catch impossible dates and a malformed TIN that
 * the AI may describe without flagging, and double-check the AI's "names match" answer.
 */
export function factChecks(ai: AiFindings, facts: DocFacts, today = new Date()): Flag[] {
  const flags: Flag[] = [];
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59).getTime();
  const issued = parseDate(ai.issueDate);
  const expires = parseDate(ai.expiryDate);

  if (issued !== null && issued > endOfToday) {
    flags.push({ level: 'high', text: `The issue date (${ai.issueDate}) is in the future. A real document can't be issued after today.` });
  }
  if (issued !== null && expires !== null && expires < issued) {
    flags.push({ level: 'high', text: `The expiry date (${ai.expiryDate}) is before the issue date (${ai.issueDate}).` });
  }
  // Mayor's/business permits in the Philippines are renewed every January.
  if (facts.documentType === 'business_permit' && expires === null && issued !== null
      && new Date(issued).getFullYear() < today.getFullYear()) {
    flags.push({ level: 'medium', text: `This permit was issued in ${new Date(issued).getFullYear()}. Business permits are renewed every year, so ask for the ${today.getFullYear()} permit.` });
  }
  // BIR Form 2303 shows the TIN: 9 digits plus a 3 to 5 digit branch code.
  if (facts.documentType === 'bir_certificate' && ai.documentNumber) {
    const digits = ai.documentNumber.replace(/\D/g, '').length;
    if (digits < 9 || digits > 14) {
      flags.push({ level: 'medium', text: `The number on the BIR certificate (${ai.documentNumber}) doesn't look like a TIN (9 digits + branch code).` });
    }
  }
  return [...flags, ...nameChecks(ai, facts)];
}

/** Our own name check, so the verdict doesn't rest on the AI's yes/no alone. */
function nameChecks(ai: AiFindings, facts: DocFacts): Flag[] {
  if (!ai.isDocument || !ai.namesOnDocument.length) return [];
  const shown = (n: number) => ai.namesOnDocument.slice(0, n).join(', ');
  if (facts.documentType === 'valid_id') {
    const others = facts.namesOnOtherDocuments ?? [];
    if (namesOverlap(ai.namesOnDocument, [facts.ownerName, ...others])) return [];
    return [{
      level: 'medium',
      text: `The name on the ID (${shown(2)}) doesn't match the account owner${others.length ? ' or the names on the other documents' : ''}.`,
    }];
  }
  if (ai.nameMatchesBusinessOrOwner && !namesOverlap(ai.namesOnDocument, [facts.businessName, facts.ownerName])) {
    return [{
      level: 'medium',
      text: `The AI said the names match, but none of the names it read (${shown(3)}) share a word with "${facts.businessName}"${facts.ownerName ? ` or "${facts.ownerName}"` : ''}. Check by eye.`,
    }];
  }
  return [];
}
