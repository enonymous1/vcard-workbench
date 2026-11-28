/**
 * Alternatives to vCard — the same Ada Lovelace contact in the four
 * formats that are real serializations of contact data, plus a status
 * row for the four that are not worth a full example.
 *
 * This tab is read-only and educational. The workbench parses, builds,
 * and exports vCard only — nothing here is parsed back, and no
 * alternative is offered as an export.
 *
 * Every example below was hand-written against its own RFC, not copied
 * from the Gemini summary PDF that prompted this tab. That summary is
 * broadly right about status, but its JSContact shape is wrong: RFC 9553
 * has no top-level `fullName` (the full name lives in `name.full`),
 * emails use `address` (not `email`), and phones use `number`
 * (not `phone`). The examples here use the real field names.
 *
 * - JSContact (RFC 9553, 2024): a redesigned JSON data model — keyed
 *   objects with `contexts`/`features` maps, not a transliteration of
 *   vCard. The successor for JMAP address books.
 * - jCard (RFC 7095, 2014): vCard 4.0 mapped 1-to-1 into JSON. Every
 *   property is a positional array [name, params, valueType, value].
 *   Survives mainly in RDAP / WHOIS responses.
 * - xCard (RFC 6351, 2011): vCard 4.0 mapped 1-to-1 into XML, same
 *   data model, element per property. Rare outside XMPP (XEP-0292).
 * - MECARD (NTT DoCoMo, 2000s): a compact single string with no
 *   BEGIN/END, no VERSION, no parameters. About half the characters of
 *   the vCard, so the QR code is simpler and scans faster. Phone
 *   cameras still parse it natively.
 */

export interface AlternativeExample {
  id: 'jscontact' | 'jcard' | 'xcard' | 'mecard';
  name: string;
  year: number;
  spec: string;
  /** One-line status, e.g. "active successor". */
  status: string;
  blurb: string;
  notes: string[];
  /** The example text, exactly as shown. */
  text: string;
}

export interface AlternativeStatus {
  name: string;
  era: string;
  serialization: string;
  status: string;
  note: string;
}

const ADA_JS_CONTACT = `{
  "@type": "Card",
  "version": "1.0",
  "uid": "urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e",
  "kind": "individual",
  "name": {
    "components": [
      { "kind": "prefix", "value": "Dr." },
      { "kind": "given", "value": "Ada" },
      { "kind": "additional", "value": "Augusta" },
      { "kind": "surname", "value": "Lovelace" }
    ],
    "isOrdered": false,
    "full": "Ada Lovelace"
  },
  "organizations": {
    "o1": {
      "name": "Analytical Engine Co.",
      "units": [
        { "name": "Research" }
      ]
    }
  },
  "titles": {
    "t1": {
      "kind": "title",
      "name": "Chief Analytical Officer",
      "organizationId": "o1"
    }
  },
  "emails": {
    "e1": {
      "contexts": { "work": true },
      "address": "ada@analytical.example"
    },
    "e2": {
      "contexts": { "private": true },
      "address": "ada.lovelace@example.org"
    }
  },
  "phones": {
    "p1": {
      "contexts": { "work": true },
      "features": { "voice": true },
      "number": "tel:+44-20-7946-0958"
    },
    "p2": {
      "contexts": { "private": true },
      "features": { "voice": true, "mobile": true },
      "number": "tel:+44-7700-900123"
    }
  },
  "links": {
    "l1": {
      "uri": "https://example.com/ada",
      "kind": "website"
    }
  },
  "addresses": {
    "a1": {
      "contexts": { "work": true },
      "components": [
        { "kind": "street", "value": "12 St James Square" },
        { "kind": "locality", "value": "London" },
        { "kind": "postcode", "value": "SW1Y 4LE" },
        { "kind": "country", "value": "United Kingdom" }
      ],
      "isOrdered": true
    }
  },
  "anniversaries": {
    "b1": {
      "kind": "birth",
      "date": { "year": 1815, "month": 12, "day": 10 }
    }
  },
  "keywords": {
    "mathematics": true,
    "computing": true,
    "history": true
  },
  "notes": {
    "n1": {
      "note": "Met at the 1843 Engine symposium, follow up in Q1."
    }
  },
  "updated": "2026-11-28T14:30:00Z"
}`;

const ADA_JCARD = `["vcard",
  [
    ["version", {}, "text", "4.0"],
    ["kind", {}, "text", "individual"],
    ["fn", {}, "text", "Ada Lovelace"],
    ["n", {}, "text", ["Lovelace", "Ada", "Augusta", "Dr.", ""]],
    ["org", {}, "text", "Analytical Engine Co.;Research"],
    ["title", {}, "text", "Chief Analytical Officer"],
    ["tel", { "type": ["work", "voice"] }, "uri", "tel:+44-20-7946-0958"],
    ["tel", { "type": ["cell", "voice"] }, "uri", "tel:+44-7700-900123"],
    ["email", { "type": "work" }, "text", "ada@analytical.example"],
    ["email", { "type": "home" }, "text", "ada.lovelace@example.org"],
    ["url", {}, "uri", "https://example.com/ada"],
    ["adr", { "type": "work" }, "text",
      ["", "", "12 St James Square", "London", "", "SW1Y 4LE", "United Kingdom"]],
    ["bday", {}, "date", "1815-12-10"],
    ["note", {}, "text", "Met at the 1843 Engine symposium, follow up in Q1."],
    ["categories", {}, "text", "mathematics", "computing", "history"],
    ["uid", {}, "uri", "urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e"],
    ["rev", {}, "timestamp", "2026-11-28T14:30:00Z"]
  ]
]`;

const ADA_XCARD = `<?xml version="1.0" encoding="UTF-8"?>
<vcards xmlns="urn:ietf:params:xml:ns:vcard-4.0">
  <vcard>
    <kind><text>individual</text></kind>
    <fn><text>Ada Lovelace</text></fn>
    <n>
      <surname>Lovelace</surname>
      <given>Ada</given>
      <additional>Augusta</additional>
      <prefix>Dr.</prefix>
      <suffix/>
    </n>
    <org><text>Analytical Engine Co.;Research</text></org>
    <title><text>Chief Analytical Officer</text></title>
    <tel>
      <parameters>
        <type><text>work</text></type>
        <type><text>voice</text></type>
      </parameters>
      <uri>tel:+44-20-7946-0958</uri>
    </tel>
    <tel>
      <parameters>
        <type><text>cell</text></type>
        <type><text>voice</text></type>
      </parameters>
      <uri>tel:+44-7700-900123</uri>
    </tel>
    <email>
      <parameters><type><text>work</text></type></parameters>
      <text>ada@analytical.example</text>
    </email>
    <email>
      <parameters><type><text>home</text></type></parameters>
      <text>ada.lovelace@example.org</text>
    </email>
    <url><uri>https://example.com/ada</uri></url>
    <adr>
      <parameters><type><text>work</text></type></parameters>
      <street>12 St James Square</street>
      <locality>London</locality>
      <code>SW1Y 4LE</code>
      <country>United Kingdom</country>
    </adr>
    <bday><date>18151210</date></bday>
    <note><text>Met at the 1843 Engine symposium, follow up in Q1.</text></note>
    <categories>
      <text>mathematics</text>
      <text>computing</text>
      <text>history</text>
    </categories>
    <uid><uri>urn:uuid:3f9d4c2a-1b7e-4a5d-9c0e-8f1a2b3c4d5e</uri></uid>
    <rev><timestamp>20261128T143000Z</timestamp></rev>
  </vcard>
</vcards>`;

const ADA_MECARD =
  'MECARD:N:Lovelace,Ada;ORG:Analytical Engine Co.;TITLE:Chief Analytical Officer;' +
  'TEL:+442079460958;TEL:+447700900123;EMAIL:ada@analytical.example;' +
  'EMAIL:ada.lovelace@example.org;URL:https://example.com/ada;' +
  'ADR:12 St James Square, London, SW1Y 4LE, United Kingdom;' +
  'BDAY:18151210;NOTE:Met at the 1843 Engine symposium;;';

export const ALTERNATIVE_EXAMPLES: AlternativeExample[] = [
  {
    id: 'jscontact',
    name: 'JSContact',
    year: 2024,
    spec: 'RFC 9553',
    status: 'active successor',
    blurb:
      'The real JSON successor: a redesigned data model for JMAP address books, not a transliteration of vCard.',
    notes: [
      'Keyed objects, not positional arrays: emails, phones, and addresses are maps keyed by id (e1, p1, a1).',
      'No top-level fullName — the full name is name.full, and name parts are kind/value components.',
      'Emails use address, phones use number (a tel: URI), and work/private are contexts maps, not TYPE= params.',
      'Birthday is an anniversary with kind birth and a PartialDate { year, month, day } — no date strings.',
      'Conversion to and from vCard is defined in RFC 9555, so nothing here is lossy by design.',
    ],
    text: ADA_JS_CONTACT,
  },
  {
    id: 'jcard',
    name: 'jCard',
    year: 2014,
    spec: 'RFC 7095',
    status: 'niche — RDAP / WHOIS',
    blurb:
      'vCard 4.0 mapped 1-to-1 into JSON: same properties, same model, brackets instead of lines.',
    notes: [
      'Every property is a positional array: [name, params, valueType, value] — the order is the meaning.',
      'Names are lowercase (fn, tel, adr); the VALUE parameter disappears because the value type says it.',
      'Structured values stay arrays: N is ["Lovelace", "Ada", "Augusta", "Dr.", ""], ADR is a 7-element array.',
      'Dates use the extended ISO form: bday is "1815-12-10", not the vCard basic form 18151210.',
      'Multi-valued properties add extra elements: categories carries three values after "text".',
    ],
    text: ADA_JCARD,
  },
  {
    id: 'xcard',
    name: 'xCard',
    year: 2011,
    spec: 'RFC 6351',
    status: 'rare — mostly XMPP',
    blurb:
      'vCard 4.0 mapped 1-to-1 into XML: same properties, same model, elements instead of lines.',
    notes: [
      'One element per property, value type as a child element: <fn><text>…</text></fn>, <tel><uri>…</uri></tel>.',
      'Parameters become a <parameters> block: <type><text>work</text></type> instead of TYPE=work.',
      'Structured values become named children: <n> has <surname>, <given>, <additional>, <prefix>, <suffix/>.',
      'Dates keep the vCard basic form: <bday><date>18151210</date></bday> — unlike jCard’s extended form.',
      'Verbose by design: the same contact takes about two and a half times the characters of the vCard.',
    ],
    text: ADA_XCARD,
  },
  {
    id: 'mecard',
    name: 'MECARD',
    year: 2000,
    spec: 'NTT DoCoMo',
    status: 'active niche — QR codes',
    blurb:
      'The compact QR alternative: one string, no BEGIN/END, no VERSION, no parameters — about half the characters.',
    notes: [
      'Name is N:Surname,Given — Lovelace,Ada — with no separate FN, N, or structured-name machinery.',
      'Phones lose their types and formatting: TEL:+442079460958 carries no work/cell distinction.',
      'No UID, no REV, no KIND, no categories: anything the QR does not need is simply dropped.',
      'Ends with a double semicolon (;;) and uses single semicolons between fields, commas inside ADR.',
      'Phone cameras still parse it natively, and the shorter string makes a physically simpler QR code.',
    ],
    text: ADA_MECARD,
  },
];

export const ALTERNATIVE_STATUSES: AlternativeStatus[] = [
  {
    name: 'hCard / h-card',
    era: '2005–present',
    serialization: 'Semantic HTML',
    status: 'active on the web',
    note: 'Not a file at all: the same fields as class attributes (p-name, u-email) in visible HTML, so crawlers and IndieWeb tools read a page directly. No example here because there is nothing to download.',
  },
  {
    name: 'Portable Contacts',
    era: '2008–2011',
    serialization: 'JSON / XML',
    status: 'defunct',
    note: 'OpenSocial’s REST/JSON address-book schema, backed by Google, Yahoo!, and Plaxo. Died as Facebook locked down its Social Graph and OpenID Connect standardized basic user claims instead.',
  },
  {
    name: 'FOAF',
    era: '2000–2010s',
    serialization: 'RDF / XML',
    status: 'mostly legacy',
    note: 'Friend of a Friend: machine-readable personal profiles and social links on your own site. Largely superseded by Schema.org Person JSON-LD for search engines.',
  },
  {
    name: 'LDIF',
    era: '1990s–present',
    serialization: 'Line-delimited text',
    status: 'active in enterprise',
    note: 'RFC 2849, the LDAP Data Interchange Format: dn: plus attr: lines for importing and replicating directory records in Active Directory and OpenLDAP. A directory-admin format, not a contact-exchange one.',
  },
];
