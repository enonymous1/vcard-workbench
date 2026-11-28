import { describe, expect, it } from 'vitest';
import {
  ALTERNATIVE_EXAMPLES,
  ALTERNATIVE_STATUSES,
  type AlternativeExample,
} from './alternatives';
import { VERSION_EXAMPLES } from './versionComparison';

const byId = (id: AlternativeExample['id']) =>
  ALTERNATIVE_EXAMPLES.find((e) => e.id === id)!;

/** Digits only, so tel: URIs, +44 numbers, and MECARD numbers compare alike. */
const digits = (s: string) => s.replace(/\D/g, '');

describe('ALTERNATIVE_EXAMPLES', () => {
  it('has one example per serialization, in the order shown', () => {
    expect(ALTERNATIVE_EXAMPLES.map((e) => e.id)).toEqual([
      'jscontact',
      'jcard',
      'xcard',
      'mecard',
    ]);
  });

  it('is the same contact in every format: both emails and both phone numbers', () => {
    const emails = ['ada@analytical.example', 'ada.lovelace@example.org'];
    const phones = ['442079460958', '447700900123'];
    for (const ex of ALTERNATIVE_EXAMPLES) {
      for (const email of emails) expect(ex.text).toContain(email);
      // MECARD keeps the numbers bare; the others wrap them in tel: URIs.
      const found = phones.filter((p) => digits(ex.text).includes(p));
      expect(found).toEqual(phones);
      // MECARD has no FN — the name is N:Surname,Given.
      if (ex.id === 'mecard') expect(ex.text).toContain('N:Lovelace,Ada');
      else expect(ex.text).toContain('Ada Lovelace');
    }
  });

  it('JSContact parses as JSON with the real RFC 9553 field names', () => {
    const card = JSON.parse(byId('jscontact').text);
    expect(card['@type']).toBe('Card');
    expect(card.version).toBe('1.0');
    expect(card.kind).toBe('individual');
    // No top-level fullName in RFC 9553 — it lives in name.full.
    expect(card.fullName).toBeUndefined();
    expect(card.name.full).toBe('Ada Lovelace');
    const kinds = card.name.components.map((c: { kind: string }) => c.kind);
    expect(kinds).toEqual(['prefix', 'given', 'additional', 'surname']);
    // Emails use `address`, phones use `number` — not `email` / `phone`.
    expect(card.emails.e1.address).toBe('ada@analytical.example');
    expect(card.emails.e1.email).toBeUndefined();
    expect(card.phones.p1.number).toBe('tel:+44-20-7946-0958');
    expect(card.phones.p1.phone).toBeUndefined();
    expect(card.organizations.o1.name).toBe('Analytical Engine Co.');
    expect(card.organizations.o1.units).toEqual([{ name: 'Research' }]);
    expect(card.titles.t1.name).toBe('Chief Analytical Officer');
    expect(card.titles.t1.organizationId).toBe('o1');
    expect(card.anniversaries.b1.kind).toBe('birth');
    expect(card.anniversaries.b1.date).toEqual({ year: 1815, month: 12, day: 10 });
    expect(card.keywords).toEqual({ mathematics: true, computing: true, history: true });
  });

  it('jCard parses as JSON: ["vcard", [...]] with positional property arrays', () => {
    const [tag, props] = JSON.parse(byId('jcard').text);
    expect(tag).toBe('vcard');
    const get = (name: string) => props.find((p: unknown[]) => p[0] === name);
    expect(get('version')).toEqual(['version', {}, 'text', '4.0']);
    expect(get('fn')).toEqual(['fn', {}, 'text', 'Ada Lovelace']);
    expect(get('n')).toEqual(['n', {}, 'text', ['Lovelace', 'Ada', 'Augusta', 'Dr.', '']]);
    // Extended ISO date form, not the vCard basic form.
    expect(get('bday')).toEqual(['bday', {}, 'date', '1815-12-10']);
    expect(get('tel')[3]).toBe('tel:+44-20-7946-0958');
    expect(get('tel')[1]).toEqual({ type: ['work', 'voice'] });
    expect(get('adr')[3]).toEqual([
      '', '', '12 St James Square', 'London', '', 'SW1Y 4LE', 'United Kingdom',
    ]);
    // Multi-valued: categories carries three values after "text".
    expect(get('categories')).toEqual([
      'categories', {}, 'text', 'mathematics', 'computing', 'history',
    ]);
    expect(get('rev')).toEqual(['rev', {}, 'timestamp', '2026-11-28T14:30:00Z']);
  });

  it('xCard is the same contact in XML, under the vCard 4.0 namespace', () => {
    const text = byId('xcard').text;
    expect(text).toContain('xmlns="urn:ietf:params:xml:ns:vcard-4.0"');
    expect(text).toContain('<fn><text>Ada Lovelace</text></fn>');
    expect(text).toContain('<surname>Lovelace</surname>');
    expect(text).toContain('<given>Ada</given>');
    expect(text).toContain('<uri>tel:+44-20-7946-0958</uri>');
    expect(text).toContain('<bday><date>18151210</date></bday>');
    // Every opened element closes (self-closing <suffix/> aside).
    for (const tag of ['vcards', 'vcard', 'fn', 'n', 'org', 'tel', 'email', 'adr', 'rev']) {
      expect(text).toContain(`</${tag}>`);
    }
  });

  it('MECARD is one compact string: no BEGIN/END, ends with ;;, shorter than the vCard', () => {
    const text = byId('mecard').text;
    expect(text.startsWith('MECARD:N:Lovelace,Ada;')).toBe(true);
    expect(text.endsWith(';;')).toBe(true);
    expect(text).not.toContain('BEGIN:VCARD');
    expect(text).not.toContain('VERSION');
    expect(text).toContain('TEL:+442079460958');
    expect(text).toContain('BDAY:18151210');
    const vcard40 = VERSION_EXAMPLES.find((e) => e.id === '4.0')!.vcf;
    expect(text.length).toBeLessThan(vcard40.length / 2);
  });

  it('size claims hold: xCard is ~2.5x the vCard, MECARD the most compact', () => {
    const lens = Object.fromEntries(
      ALTERNATIVE_EXAMPLES.map((e) => [e.id, e.text.length]),
    );
    const vcard40 = VERSION_EXAMPLES.find((e) => e.id === '4.0')!.vcf.length;
    expect(lens.xcard).toBeGreaterThan(vcard40 * 2);
    expect(lens.xcard).toBeLessThan(vcard40 * 3);
    expect(lens.mecard).toBeLessThan(lens.jcard);
    expect(lens.mecard).toBeLessThan(lens.jscontact);
    expect(lens.mecard).toBeLessThan(lens.xcard);
  });
});

describe('ALTERNATIVE_STATUSES', () => {
  it('covers the four formats without full examples, with honest statuses', () => {
    expect(ALTERNATIVE_STATUSES.map((s) => s.name)).toEqual([
      'hCard / h-card',
      'Portable Contacts',
      'FOAF',
      'LDIF',
    ]);
    const byName = Object.fromEntries(ALTERNATIVE_STATUSES.map((s) => [s.name, s.status]));
    expect(byName['Portable Contacts']).toBe('defunct');
    expect(byName['FOAF']).toBe('mostly legacy');
    expect(byName['LDIF']).toBe('active in enterprise');
    expect(byName['hCard / h-card']).toBe('active on the web');
  });
});
