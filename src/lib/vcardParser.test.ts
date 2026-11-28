import { describe, expect, it } from 'vitest';
import {
  decodeQuotedPrintable,
  getProperties,
  getProperty,
  parsePropertyLine,
  parseVCard,
  unfoldLines,
  unescapeValue,
} from './vcardParser';

describe('unfoldLines', () => {
  it('unfolds CRLF continuation lines (space)', () => {
    const out = unfoldLines('NOTE:First part\r\n second part\r\nFN:Ada');
    expect(out).toHaveLength(2);
    expect(out[0].text).toBe('NOTE:First partsecond part');
    expect(out[0].lineNumber).toBe(1);
    expect(out[1].lineNumber).toBe(3);
  });

  it('unfolds LF continuation lines (tab)', () => {
    const out = unfoldLines('NOTE:First\n\tsecond\nFN:Ada');
    expect(out).toHaveLength(2);
    expect(out[0].text).toBe('NOTE:Firstsecond');
  });

  it('keeps non-continuation lines separate', () => {
    expect(unfoldLines('FN:Ada\nN:Lovelace;Ada')).toHaveLength(2);
  });
});

describe('unescapeValue', () => {
  it('unescapes comma, semicolon, backslash and newline', () => {
    expect(unescapeValue('a\\,b\\;c\\\\d\\ne\\Nf')).toBe('a,b;c\\d\ne\nf');
  });
});

describe('decodeQuotedPrintable', () => {
  it('decodes =XX escapes and soft line breaks', () => {
    expect(decodeQuotedPrintable('visionary=2C designer=\n of engines')).toBe(
      'visionary, designer of engines',
    );
  });

  it('decodes UTF-8 bytes', () => {
    expect(decodeQuotedPrintable('caf=C3=A9')).toBe('café');
  });
});

describe('parsePropertyLine', () => {
  it('parses group, name, params and value with line numbers', () => {
    const prop = parsePropertyLine({
      text: 'item1.EMAIL;TYPE=work:ada@example.com',
      lineNumber: 5,
    });
    expect(prop?.group).toBe('item1');
    expect(prop?.name).toBe('EMAIL');
    expect(prop?.params).toEqual({ TYPE: 'work' });
    expect(prop?.value).toBe('ada@example.com');
    expect(prop?.lineNumber).toBe(5);
  });

  it('splits multi-value params on commas', () => {
    const prop = parsePropertyLine({
      text: 'TEL;TYPE=work,voice:+44 20 7946 0958',
      lineNumber: 1,
    });
    expect(prop?.params['TYPE']).toEqual(['work', 'voice']);
  });

  it('returns null for blank lines', () => {
    expect(parsePropertyLine({ text: '   ', lineNumber: 1 })).toBeNull();
  });
});

describe('parseVCard', () => {
  it('parses a single v4.0 card', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada Lovelace\r\nN:Lovelace;Ada\r\nEND:VCARD\r\n',
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].version).toBe('4.0');
    expect(getProperty(cards[0], 'FN')).toBe('Ada Lovelace');
    expect(cards[0].warnings).toHaveLength(1); // MALFORMED_N (2 of 5 components)
    expect(cards[0].warnings[0].code).toBe('MALFORMED_N');
  });

  it('splits multi-contact files cleanly', () => {
    const text =
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:One\r\nEND:VCARD\r\n' +
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Two\r\nEND:VCARD\r\n';
    const cards = parseVCard(text);
    expect(cards).toHaveLength(2);
    expect(getProperty(cards[0], 'FN')).toBe('One');
    expect(getProperty(cards[1], 'FN')).toBe('Two');
    expect(cards[1].version).toBe('3.0');
  });

  it('warns on missing FN and missing VERSION', () => {
    const cards = parseVCard('BEGIN:VCARD\r\nN:Doe;John\r\nEND:VCARD\r\n');
    const codes = cards[0].warnings.map((w) => w.code);
    expect(codes).toContain('MISSING_FN');
    expect(codes).toContain('MISSING_VERSION');
  });

  it('warns on malformed N semicolon components', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:X\r\nN:OnlyOne\r\nEND:VCARD\r\n',
    );
    expect(cards[0].warnings.some((w) => w.code === 'MALFORMED_N')).toBe(true);
  });

  it('warns on v4-only properties under a v3 header', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:X\r\nN:A;B;C;D;E\r\nKIND:individual\r\nGENDER:F\r\nEND:VCARD\r\n',
    );
    const v4 = cards[0].warnings.filter((w) => w.code === 'V4_ONLY_IN_V3');
    expect(v4).toHaveLength(2);
  });

  it('warns on unsupported VERSION 2.1 but still parses best-effort', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:2.1\r\nFN:Charles Babbage\r\nN:Babbage;Charles;;Mr.;\r\nEND:VCARD\r\n',
    );
    expect(cards).toHaveLength(1);
    expect(getProperty(cards[0], 'FN')).toBe('Charles Babbage');
    const w = cards[0].warnings.find((x) => x.code === 'UNSUPPORTED_VERSION');
    expect(w).toBeDefined();
    expect(w?.message).toMatch(/2\.1/);
    expect(w?.message).toMatch(/best-effort/);
  });

  it('decodes QUOTED-PRINTABLE values', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:X\r\nNOTE;ENCODING=QUOTED-PRINTABLE:caf=C3=A9=2C tea\r\nEND:VCARD\r\n',
    );
    expect(getProperty(cards[0], 'NOTE')).toBe('café, tea');
  });

  it('preserves BASE64 PHOTO payloads verbatim and X-* properties', () => {
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const cards = parseVCard(
      `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:X\r\nPHOTO;ENCODING=b;TYPE=JPEG:${b64}\r\nX-CUSTOM:keep-me\r\nEND:VCARD\r\n`,
    );
    expect(getProperty(cards[0], 'PHOTO')).toBe(b64);
    expect(getProperty(cards[0], 'X-CUSTOM')).toBe('keep-me');
  });

  it('unescapes values on import', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Ada\\, Dr.\r\nNOTE:line1\\nline2\r\nEND:VCARD\r\n',
    );
    expect(getProperty(cards[0], 'FN')).toBe('Ada, Dr.');
    expect(getProperty(cards[0], 'NOTE')).toBe('line1\nline2');
  });

  it('warns on an unclosed card instead of dropping it', () => {
    const cards = parseVCard('BEGIN:VCARD\r\nVERSION:4.0\r\nFN:No End\r\n');
    expect(cards).toHaveLength(1);
    expect(cards[0].warnings.some((w) => w.code === 'UNCLOSED_CARD')).toBe(true);
  });

  it('getProperties returns all matching properties', () => {
    const cards = parseVCard(
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:X\r\nTEL:+1\r\nTEL:+2\r\nEND:VCARD\r\n',
    );
    expect(getProperties(cards[0], 'TEL')).toHaveLength(2);
  });
});
