/**
 * Built-in sample `.vcf` presets for the "Load Sample .vcf" dropdown.
 *
 * Note on the legacy sample: this workbench officially supports vCard 3.0
 * and 4.0 only. The legacy sample is VERSION 2.1 on purpose — the parser
 * handles it best-effort and raises an explicit UNSUPPORTED_VERSION warning;
 * it is never exported as 2.1 (export always uses 3.0 or 4.0).
 */

export interface Sample {
  id: string;
  label: string;
  description: string;
  vcf: string;
}

export const SAMPLES: Sample[] = [
  {
    id: 'executive',
    label: 'Single Executive Card',
    description: 'One polished vCard 4.0 contact with org, title, and multiple channels.',
    vcf: [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Ada Lovelace',
      'N:Lovelace;Ada;Augusta;Dr.;',
      'NICKNAME:Ada',
      'ORG:Analytical Engine Co.;Research',
      'TITLE:Chief Analytical Officer',
      'ROLE:Mathematician',
      'TEL;TYPE=work,voice:+44 20 7946 0958',
      'TEL;TYPE=cell,voice:+44 7700 900123',
      'EMAIL;TYPE=work:ada@analytical.example',
      'EMAIL;TYPE=personal:ada.lovelace@example.org',
      'URL:https://example.com/ada',
      'ADR;TYPE=work:;;12 St James Square;London;;SW1Y 4LE;United Kingdom',
      'BDAY:18151210',
      'NOTE:Met at the 1843 Engine symposium\\, follow up in Q1.',
      'CATEGORIES:mathematics,computing,history',
      'UID:urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e',
      'REV:20261128T143000Z',
      'END:VCARD',
      '',
    ].join('\r\n'),
  },
  {
    id: 'team',
    label: 'Multi-Contact Team Export',
    description: 'Three vCard 4.0 contacts in one file — the Batch tab lights up.',
    vcf: [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Grace Hopper',
      'N:Hopper;Grace;Brewster;Rear Admiral;',
      'ORG:United States Navy;Computing',
      'TITLE:Director of Programming Languages',
      'EMAIL;TYPE=work:grace.hopper@navy.example',
      'TEL;TYPE=work,voice:+1-202-555-0148',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Alan Turing',
      'N:Turing;Alan;Mathison;;',
      'ORG:Bletchley Park;Hut 8',
      'TITLE:Cryptanalyst',
      'EMAIL;TYPE=work:alan.turing@bletchley.example',
      'TEL;TYPE=work,voice:+44 20 7946 0117',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Katherine Johnson',
      'N:Johnson;Katherine;Coleman;;',
      'ORG:NASA;Langley Research Center',
      'TITLE:Research Mathematician',
      'EMAIL;TYPE=work:katherine.johnson@nasa.example',
      'TEL;TYPE=work,voice:+1-757-555-0193',
      'END:VCARD',
      '',
    ].join('\r\n'),
  },
  {
    id: 'international',
    label: 'International UTF-8 Contact',
    description: 'Non-ASCII names, addresses and notes — UTF-8 throughout, no encoding hacks.',
    vcf: [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Chloé Müller-Schmidt',
      'N:Müller-Schmidt;Chloé;Élise;;',
      'ORG:Société Générale d’Ingénierie;Zürich',
      'TITLE:Directrice Technique — R&D',
      'EMAIL;TYPE=work:chloe.mueller-schmidt@example.ch',
      'TEL;TYPE=work,voice:+41 44 555 01 42',
      'ADR;TYPE=work:;;Bahnhofstrasse 52;Zürich;;8001;Switzerland',
      'NOTE:Préfère être contactée en français ou en allemand. Café ☕ le mardi.',
      'TZ:Europe/Zurich',
      'LANGUAGE:fr-CH',
      'END:VCARD',
      '',
    ].join('\r\n'),
  },
  {
    id: 'legacy',
    label: 'Legacy v2.1 / 3.0 Edge-Case Sample',
    description:
      'v2.1 header (unsupported — best-effort parse + warning), folded lines, escaped characters, quoted-printable and a custom X-* property.',
    vcf: [
      'BEGIN:VCARD',
      'VERSION:2.1',
      'FN:Charles Babbage',
      'N:Babbage;Charles;;Mr.;',
      'ORG:Difference Engine Co.',
      'TITLE:Inventor of the Analytical Engine',
      'TEL;WORK;VOICE:+44 20 7946 0182',
      'EMAIL;INTERNET:charles.babbage@example.co.uk',
      'NOTE;ENCODING=QUOTED-PRINTABLE:First computer programmer=2C visionary=2C',
      ' and designer of the Difference Engine. This note was folded across',
      ' two lines and quoted-printable encoded.',
      'X-SOCIALPROFILE;TYPE=twitter:https://x.com/charlesbabbage',
      'END:VCARD',
      '',
    ].join('\r\n'),
  },
];
