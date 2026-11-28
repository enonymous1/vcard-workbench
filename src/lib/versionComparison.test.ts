import { describe, expect, it } from 'vitest';
import { parseVCard } from './vcardParser';
import { VERSION_EXAMPLES, differingLines } from './versionComparison';

describe('VERSION_EXAMPLES', () => {
  it('has one example per version, in chronological order', () => {
    expect(VERSION_EXAMPLES.map((e) => e.id)).toEqual(['2.1', '3.0', '4.0']);
    expect(VERSION_EXAMPLES.map((e) => e.year)).toEqual([1996, 1998, 2011]);
    expect(VERSION_EXAMPLES.map((e) => e.spec)).toEqual([
      'Versit Consortium',
      'RFC 2426',
      'RFC 6350',
    ]);
  });

  it('is the same contact in every version (same FN, N, ORG, phones, email)', () => {
    for (const ex of VERSION_EXAMPLES) {
      const [card] = parseVCard(ex.vcf);
      expect(card.properties.find((p) => p.name === 'FN')?.value).toBe('Ada Lovelace');
      expect(card.properties.find((p) => p.name === 'N')?.value).toBe(
        'Lovelace;Ada;Augusta;Dr.;',
      );
      expect(card.properties.find((p) => p.name === 'ORG')?.value).toBe(
        'Analytical Engine Co.;Research',
      );
      // Same two numbers in every version — only the 4.0 form wraps them
      // in tel: URIs, so compare digits, not the raw value.
      const digits = card.properties
        .filter((p) => p.name === 'TEL')
        .map((p) => p.value.replace(/\D/g, ''));
      expect(digits).toEqual(['442079460958', '447700900123']);
    }
  });

  it('2.1 parses best-effort with an UNSUPPORTED_VERSION warning; 3.0/4.0 do not', () => {
    const [v21] = parseVCard(VERSION_EXAMPLES[0].vcf);
    expect(v21.warnings.some((w) => w.code === 'UNSUPPORTED_VERSION')).toBe(true);
    for (const ex of VERSION_EXAMPLES.slice(1)) {
      const [card] = parseVCard(ex.vcf);
      expect(card.warnings.some((w) => w.code === 'UNSUPPORTED_VERSION')).toBe(false);
      expect(card.warnings).toHaveLength(0);
    }
  });

  it('shows the real syntax differences: bare params in 2.1, TYPE= in 3.0, tel: URIs + KIND in 4.0', () => {
    const [v21, v30, v40] = VERSION_EXAMPLES.map((e) => e.vcf);
    expect(v21).toContain('TEL;WORK;VOICE:+44 20 7946 0958');
    expect(v21).toContain('EMAIL;INTERNET:ada@analytical.example');
    expect(v21).toContain('NOTE;ENCODING=QUOTED-PRINTABLE:Met at the 1843 Engine symposium=2C');
    expect(v21).not.toContain('KIND:');
    expect(v30).toContain('TEL;TYPE=work,voice:+44 20 7946 0958');
    expect(v30).toContain('ADR;TYPE=work:');
    expect(v30).not.toContain('KIND:');
    expect(v40).toContain('KIND:individual');
    expect(v40).toContain('TEL;TYPE=work,voice;VALUE=uri:tel:+44-20-7946-0958');
    expect(v40).toContain('TEL;TYPE=cell,voice;VALUE=uri:tel:+44-7700-900123');
    // Quoted-printable is gone after 2.1.
    expect(v30).not.toContain('QUOTED-PRINTABLE');
    expect(v40).not.toContain('QUOTED-PRINTABLE');
  });

  it('the quoted-printable NOTE in 2.1 decodes to the same text as the plain NOTE in 3.0/4.0', () => {
    const notes = VERSION_EXAMPLES.map(
      (ex) => parseVCard(ex.vcf)[0].properties.find((p) => p.name === 'NOTE')?.value,
    );
    expect(notes[0]).toBe('Met at the 1843 Engine symposium, follow up in Q1.');
    expect(notes[1]).toBe(notes[0]);
    expect(notes[2]).toBe(notes[0]);
  });
});

describe('differingLines', () => {
  it('flags version-specific lines and leaves shared lines alone', () => {
    const diff = differingLines(VERSION_EXAMPLES);
    expect(diff.has('VERSION:2.1')).toBe(true);
    expect(diff.has('VERSION:3.0')).toBe(true);
    expect(diff.has('VERSION:4.0')).toBe(true);
    expect(diff.has('KIND:individual')).toBe(true);
    expect(diff.has('TEL;WORK;VOICE:+44 20 7946 0958')).toBe(true);
    expect(diff.has('TEL;TYPE=work,voice;VALUE=uri:tel:+44-20-7946-0958')).toBe(true);
    // Shared contact lines are not differences.
    expect(diff.has('FN:Ada Lovelace')).toBe(false);
    expect(diff.has('N:Lovelace;Ada;Augusta;Dr.;')).toBe(false);
    expect(diff.has('TITLE:Chief Analytical Officer')).toBe(false);
    expect(diff.has('CATEGORIES:mathematics,computing,history')).toBe(false);
  });
});
