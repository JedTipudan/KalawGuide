import { factChecks, namesOverlap, type DocFacts } from './factChecks';
import { decide, type AiFindings, type LocalSignals } from './verdict';

const clean: LocalSignals = { sameImageElsewhere: [], sameNumberElsewhere: [], sameImageOtherType: [], lowQuality: false, unreadable: false };
const permit: AiFindings = {
  isDocument: true, detectedType: "Mayor's Permit", matchesExpectedType: true, namesOnDocument: ['SUNRISE RESORT', 'Juan Dela Cruz'],
  nameMatchesBusinessOrOwner: true, documentNumber: 'BP-2026-00123', issuer: 'City of Mati BPLO',
  issueDate: '2026-01-10', expiryDate: '2026-12-31', tamperingSigns: [], isScreenshotOrPhotocopy: false,
  legible: true, authenticityScore: 90, summary: 'Clear Mati business permit.',
};
const facts: DocFacts = { documentType: 'business_permit', businessName: 'Sunrise Beach Resort', ownerName: 'Juan Dela Cruz' };
const today = new Date('2026-12-07T08:00:00');

describe('names', () => {
  it('ignores company words and accents when comparing names', () => {
    expect(namesOverlap(['SUNRISE RESORT INC.'], ['Sunrise Beach Resort'])).toBe(true);
    expect(namesOverlap(['Peñafrancia Inn'], ['Penafrancia Lodge'])).toBe(true);
    expect(namesOverlap(['Moonlight Resort'], ['Sunrise Beach Resort', null])).toBe(false);
  });
});

describe('factChecks', () => {
  it('passes a clear, current, matching permit', () => {
    expect(factChecks(permit, facts, today)).toEqual([]);
    expect(decide(permit, clean, today, facts).verdict).toBe('legit');
  });

  it('marks a document dated in the future as possibly fake', () => {
    const d = decide({ ...permit, issueDate: '2027-03-01', expiryDate: '2027-12-31' }, clean, today, facts);
    expect(d.verdict).toBe('suspicious');
    expect(d.flags.some(f => /in the future/.test(f.text))).toBe(true);
  });

  it('marks expiry before issue as possibly fake', () => {
    expect(decide({ ...permit, expiryDate: '2025-12-31' }, clean, today, facts).flags.some(f => /before the issue date/.test(f.text))).toBe(true);
  });

  it('asks for this year\'s permit when an old one has no expiry date', () => {
    const flags = factChecks({ ...permit, issueDate: '2024-02-01', expiryDate: null }, facts, today);
    expect(flags).toEqual([expect.objectContaining({ level: 'medium', text: expect.stringMatching(/ask for the 2026 permit/) })]);
  });

  it('checks that a BIR certificate number looks like a TIN', () => {
    const bir = { ...facts, documentType: 'bir_certificate' };
    expect(factChecks({ ...permit, documentNumber: '123-456-789-00000' }, bir, today)).toEqual([]);
    expect(factChecks({ ...permit, documentNumber: '12345' }, bir, today)[0].text).toMatch(/doesn't look like a TIN/);
  });

  it('does not take the AI\'s word that unrelated names match', () => {
    const flags = factChecks({ ...permit, namesOnDocument: ['Moonlight Lodge'], nameMatchesBusinessOrOwner: true }, facts, today);
    expect(flags[0].text).toMatch(/AI said the names match/);
  });

  it('checks the owner\'s ID against the account owner and the permit', () => {
    const id = { ...facts, documentType: 'valid_id', ownerName: 'J. Cruz', namesOnOtherDocuments: ['Juan Dela Cruz'] };
    const idCard = { ...permit, detectedType: 'Driver\'s license', issueDate: '2023-05-01', expiryDate: '2028-05-01' };
    expect(factChecks({ ...idCard, namesOnDocument: ['JUAN P. DELA CRUZ'] }, id, today)).toEqual([]);
    expect(factChecks({ ...idCard, namesOnDocument: ['MARIA SANTOS'] }, id, today)[0].text).toMatch(/name on the ID/);
  });

  it('is skipped when no facts are given (older callers)', () => {
    expect(decide({ ...permit, issueDate: '2027-03-01' }, clean, today).verdict).toBe('legit');
  });
});
