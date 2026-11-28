import { describe, expect, it } from 'vitest';
import { parseVCard } from './vcardParser';
import {
  buildCard,
  escapeStructured,
  escapeValue,
  foldLine,
  serializeCard,
  serializeCards,
} from './vcardSerializer';

describe('escapeValue', () => {
  it('escapes backslash, newline, comma and semicolon', () => {
    expect(escapeValue('a\\b\nc,d;e')).toBe('a\\\\b\\nc\\,d\\;e');
  });
});

describe('foldLine', () => {
  it('leaves short lines alone', () => {
    expect(foldLine('FN:Ada')).toBe('FN:Ada');
  });

  it('folds long lines at 75 octets with CRLF + space', () => {
    const long = 'NOTE:' + 'x'.repeat(100);
    const folded = foldLine(long);
    expect(folded).toContain('\r\n ');
    for (const chunk of folded.split('\r\n ')) {
      expect(new TextEncoder().encode(chunk).length).toBeLessThanOrEqual(75);
    }
    // Unfolding restores the original line.
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });

  it('never splits a multi-byte UTF-8 character', () => {
    const long = 'NOTE:' + 'é'.repeat(60); // 2 octets each
    const folded = foldLine(long);
    for (const chunk of folded.split('\r\n ')) {
      expect(new TextEncoder().encode(chunk).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });
});

describe('serializeCard', () => {
  it('emits CRLF line endings with VERSION first and a trailing CRLF', () => {
    const card = buildCard({ fn: 'Ada Lovelace', email: 'ada@example.com' }, '4.0');
    const out = serializeCard(card);
    expect(out).toMatch(/^BEGIN:VCARD\r\nVERSION:4\.0\r\n/);
    expect(out).toContain('FN:Ada Lovelace\r\n');
    expect(out.endsWith('END:VCARD\r\n')).toBe(true);
    // Every line break is CRLF — no bare LF anywhere.
    expect(out.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('escapes values on export', () => {
    const card = buildCard({ fn: 'Ada, Dr.', note: 'line1\nline2' }, '4.0');
    const out = serializeCard(card);
    expect(out).toContain('FN:Ada\\, Dr.');
    expect(out).toContain('NOTE:line1\\nline2');
  });

  it('keeps structural separators bare in N, ADR, ORG, CATEGORIES, NICKNAME', () => {
    // Regression: escapeValue used to escape every `;` and `,`, so the
    // exported N was a single component ("Lovelace;Ada;…") and CATEGORIES
    // a single category — any real phone/importer scanning the QR would
    // have imported a garbled name and address. Separators stay bare;
    // commas/semicolons *inside* a component are still escaped.
    const card = buildCard(
      {
        fn: 'Ada Lovelace',
        nFamily: 'Lovelace',
        nGiven: 'Ada',
        nAdditional: 'Augusta',
        nPrefix: 'Dr.',
        org: 'Analytical Engine Co.;Research',
        adr: ';;12 St James Square;London;;SW1Y 4LE;United Kingdom',
        categories: 'mathematics,computing,history',
        // A `;` inside a nickname is content, not a separator (`,` is
        // NICKNAME's separator), so it must still be escaped.
        nickname: 'Ada;The Enchantress',
      },
      '4.0',
    );
    const out = serializeCard(card);
    expect(out).toContain('N:Lovelace;Ada;Augusta;Dr.;\r\n');
    expect(out).toContain('ORG:Analytical Engine Co.;Research\r\n');
    expect(out).toContain('ADR:;;12 St James Square;London;;SW1Y 4LE;United Kingdom\r\n');
    expect(out).toContain('CATEGORIES:mathematics,computing,history\r\n');
    expect(out).toContain('NICKNAME:Ada\\;The Enchantress\r\n');
    expect(out).not.toContain('N:Lovelace\\;');
    expect(out).not.toContain('CATEGORIES:mathematics\\,');
  });

  it('escapeStructured escapes inside components only', () => {
    expect(escapeStructured('a;b,c;d', ';')).toBe('a;b\\,c;d');
    expect(escapeStructured('a,b;c,d', ',')).toBe('a,b\\;c,d');
  });

  it('respects a version override', () => {
    const card = buildCard({ fn: 'Ada' }, '4.0');
    expect(serializeCard(card, '3.0')).toContain('VERSION:3.0');
  });
});

describe('round-trips', () => {
  it('v4.0 parse → serialize → parse preserves values', () => {
    const src =
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada Lovelace\r\nN:Lovelace;Ada;Augusta;Dr.;\r\n' +
      'EMAIL;TYPE=work:ada@example.com\r\nNOTE:Hello\\, world\\nSecond line\r\nEND:VCARD\r\n';
    const [card] = parseVCard(src);
    const out = serializeCard(card);
    const [again] = parseVCard(out);
    expect(again.properties.map((p) => [p.name, p.value])).toEqual(
      card.properties.map((p) => [p.name, p.value]),
    );
    expect(again.version).toBe('4.0');
  });

  it('v3.0 parse → serialize → parse preserves values', () => {
    const src =
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Grace Hopper\r\nN:Hopper;Grace;Brewster;;\r\n' +
      'TEL;TYPE=work,voice:+1-202-555-0148\r\nEND:VCARD\r\n';
    const [card] = parseVCard(src);
    const [again] = parseVCard(serializeCard(card));
    expect(again.version).toBe('3.0');
    expect(again.properties.find((p) => p.name === 'TEL')?.value).toBe('+1-202-555-0148');
    expect(again.properties.find((p) => p.name === 'TEL')?.params['TYPE']).toEqual([
      'work',
      'voice',
    ]);
  });

  it('multi-contact serialize joins cards and re-parses to the same count', () => {
    const src =
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:One\r\nEND:VCARD\r\n' +
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Two\r\nEND:VCARD\r\n';
    const cards = parseVCard(src);
    const out = serializeCards(cards);
    expect(parseVCard(out)).toHaveLength(2);
    expect(out).toMatch(/END:VCARD\r\nBEGIN:VCARD\r\n/);
  });

  it('folded long lines survive a round-trip', () => {
    const card = buildCard({ fn: 'Ada', note: 'x'.repeat(200) }, '4.0');
    const out = serializeCard(card);
    expect(out).toContain('\r\n ');
    const [again] = parseVCard(out);
    expect(again.properties.find((p) => p.name === 'NOTE')?.value).toBe('x'.repeat(200));
  });

  it('BASE64 PHOTO survives a round-trip verbatim', () => {
    const b64 = 'aGVsbG8gd29ybGQ=';
    const src = `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:X\r\nPHOTO;ENCODING=b;TYPE=JPEG:${b64}\r\nEND:VCARD\r\n`;
    const [card] = parseVCard(src);
    const [again] = parseVCard(serializeCard(card));
    expect(again.properties.find((p) => p.name === 'PHOTO')?.value).toBe(b64);
  });
});

describe('buildCard', () => {
  it('assembles N from five components and skips empty fields', () => {
    const card = buildCard(
      { fn: 'Ada', nFamily: 'Lovelace', nGiven: 'Ada', tel: '+44 1', telType: 'work' },
      '4.0',
    );
    expect(card.properties.find((p) => p.name === 'N')?.value).toBe('Lovelace;Ada;;;');
    expect(card.properties.find((p) => p.name === 'TEL')?.params['TYPE']).toBe('work');
    expect(card.properties.some((p) => p.name === 'ORG')).toBe(false);
  });
});
