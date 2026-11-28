/**
 * Version comparison — the same contact, Ada Lovelace, written as
 * vCard 2.1, 3.0, and 4.0 side by side.
 *
 * History (checked against the RFCs and version guides):
 * - 2.1 (1996, Versit Consortium): bare type parameters (`TEL;WORK;VOICE`),
 *   per-property CHARSET, QUOTED-PRINTABLE for non-ASCII text, and
 *   `PHOTO;ENCODING=BASE64`. No TYPE= syntax. This workbench parses it
 *   best-effort only and never exports it.
 * - 3.0 (1998, RFC 2426): `TYPE=work,voice` parameters, UTF-8 assumed,
 *   binary data as `ENCODING=b` (Base64). Still the widest-supported
 *   version — the safest export choice.
 * - 4.0 (2011, RFC 6350): UTF-8 only, ENCODING and CHARSET parameters
 *   removed entirely, phones as `tel:` URIs (`VALUE=uri`), photos as
 *   `data:` URIs, and new properties KIND, GENDER, ANNIVERSARY.
 *
 * The three texts below are hand-authored to each version's own rules —
 * they are not produced by the serializer, which only emits 3.0/4.0.
 * Every card carries the same contact, so only the version-specific
 * lines differ; the UI highlights exactly those lines.
 */

export interface VersionExample {
  /** Version label, e.g. "2.1". */
  id: '2.1' | '3.0' | '4.0';
  version: string;
  year: number;
  /** Spec reference, e.g. "RFC 2426". */
  spec: string;
  /** Support status in this workbench. */
  status: 'supported' | 'best-effort';
  blurb: string;
  /** What changed in this version, as shown by the example. */
  notes: string[];
  /** The example card, CRLF line endings. */
  vcf: string;
}

const ADA_21 = [
  'BEGIN:VCARD',
  'VERSION:2.1',
  'FN:Ada Lovelace',
  'N:Lovelace;Ada;Augusta;Dr.;',
  'ORG:Analytical Engine Co.;Research',
  'TITLE:Chief Analytical Officer',
  'TEL;WORK;VOICE:+44 20 7946 0958',
  'TEL;CELL;VOICE:+44 7700 900123',
  'EMAIL;INTERNET:ada@analytical.example',
  'URL:https://example.com/ada',
  'ADR;WORK:;;12 St James Square;London;;SW1Y 4LE;United Kingdom',
  'BDAY:18151210',
  'NOTE;ENCODING=QUOTED-PRINTABLE:Met at the 1843 Engine symposium=2C follow up in Q1.',
  'CATEGORIES:mathematics,computing,history',
  'END:VCARD',
  '',
].join('\r\n');

const ADA_30 = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'FN:Ada Lovelace',
  'N:Lovelace;Ada;Augusta;Dr.;',
  'ORG:Analytical Engine Co.;Research',
  'TITLE:Chief Analytical Officer',
  'TEL;TYPE=work,voice:+44 20 7946 0958',
  'TEL;TYPE=cell,voice:+44 7700 900123',
  'EMAIL;TYPE=work:ada@analytical.example',
  'EMAIL;TYPE=home:ada.lovelace@example.org',
  'URL:https://example.com/ada',
  'ADR;TYPE=work:;;12 St James Square;London;;SW1Y 4LE;United Kingdom',
  'BDAY:18151210',
  'NOTE:Met at the 1843 Engine symposium\\, follow up in Q1.',
  'CATEGORIES:mathematics,computing,history',
  'UID:urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e',
  'REV:20261128T143000Z',
  'END:VCARD',
  '',
].join('\r\n');

const ADA_40 = [
  'BEGIN:VCARD',
  'VERSION:4.0',
  'KIND:individual',
  'FN:Ada Lovelace',
  'N:Lovelace;Ada;Augusta;Dr.;',
  'ORG:Analytical Engine Co.;Research',
  'TITLE:Chief Analytical Officer',
  'TEL;TYPE=work,voice;VALUE=uri:tel:+44-20-7946-0958',
  'TEL;TYPE=cell,voice;VALUE=uri:tel:+44-7700-900123',
  'EMAIL;TYPE=work:ada@analytical.example',
  'EMAIL;TYPE=home:ada.lovelace@example.org',
  'URL:https://example.com/ada',
  'ADR;TYPE=work:;;12 St James Square;London;;SW1Y 4LE;United Kingdom',
  'BDAY:18151210',
  'NOTE:Met at the 1843 Engine symposium\\, follow up in Q1.',
  'CATEGORIES:mathematics,computing,history',
  'UID:urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e',
  'REV:20261128T143000Z',
  'END:VCARD',
  '',
].join('\r\n');

export const VERSION_EXAMPLES: VersionExample[] = [
  {
    id: '2.1',
    version: '2.1',
    year: 1996,
    spec: 'Versit Consortium',
    status: 'best-effort',
    blurb: 'The original. Bare parameters, quoted-printable text, Base64 photos.',
    notes: [
      'Bare type parameters, no TYPE= key: TEL;WORK;VOICE, EMAIL;INTERNET, ADR;WORK.',
      'Non-ASCII text is quoted-printable: the comma in NOTE is =2C, with ENCODING=QUOTED-PRINTABLE on the line.',
      'Photos are PHOTO;ENCODING=BASE64 (inline Base64, not a data: URI).',
      'No KIND, no UID/REV in this example. Parsed best-effort here — never exported as 2.1.',
    ],
    vcf: ADA_21,
  },
  {
    id: '3.0',
    version: '3.0',
    year: 1998,
    spec: 'RFC 2426',
    status: 'supported',
    blurb: 'The interchange standard. TYPE= parameters, UTF-8, ENCODING=b for binary.',
    notes: [
      'Parameters become TYPE=work,voice — the form almost every exporter still emits.',
      'Text is plain UTF-8; the comma in NOTE is backslash-escaped, not quoted-printable.',
      'Binary data (photos) uses PHOTO;ENCODING=b;TYPE=JPEG with inline Base64.',
      'FN is required; UID and REV identify and timestamp the card. Safest export choice.',
    ],
    vcf: ADA_30,
  },
  {
    id: '4.0',
    version: '4.0',
    year: 2011,
    spec: 'RFC 6350',
    status: 'supported',
    blurb: 'The current spec. UTF-8 only, tel: URIs, data: URIs, and KIND.',
    notes: [
      'ENCODING and CHARSET parameters are gone entirely — UTF-8 is the only charset.',
      'Phones are URIs: TEL;TYPE=work,voice;VALUE=uri:tel:+44-20-7946-0958.',
      'Photos are PHOTO:data:image/jpeg;base64,… (a data: URI), not ENCODING=b.',
      'New in 4.0: KIND:individual here, plus GENDER, ANNIVERSARY, and MEMBER for groups.',
    ],
    vcf: ADA_40,
  },
];

/**
 * Lines that are NOT identical in all three version examples, by exact
 * text. The UI highlights these — everything unhighlighted is the same
 * contact, byte for byte, in every version.
 */
export function differingLines(examples: VersionExample[]): Set<string> {
  const counts = new Map<string, number>();
  for (const ex of examples) {
    for (const line of new Set(ex.vcf.split(/\r\n|\n/))) {
      if (line === '') continue;
      counts.set(line, (counts.get(line) ?? 0) + 1);
    }
  }
  const out = new Set<string>();
  for (const [line, n] of counts) {
    if (n < examples.length) out.add(line);
  }
  return out;
}
