/**
 * vCard serializer — RFC 2426 (vCard 3.0) / RFC 6350 (vCard 4.0).
 *
 * Escapes text values on export, folds long lines at 75 octets
 * (CRLF + single space continuation), and always emits CRLF (`\r\n`)
 * line endings. Round-trips the output of `vcardParser.parseVCard`.
 */
import type { VCard, VCardProperty } from './vcardParser';

const CRLF = '\r\n';

/** Escape a vCard text value: `\` → `\\`, newline → `\n`, `,` → `\,`, `;` → `\;`. */
export function escapeValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Properties whose value is a list of components joined by `;` (RFC 6350 §6:
 * N has 5 components, ADR has 7, ORG is name + org units). The `;` between
 * components is structural and must stay bare — escaping it would collapse
 * the whole value into a single component for any real reader. Each
 * component is escaped on its own, then re-joined with a bare `;`.
 */
const SEMICOLON_STRUCTURED = new Set(['N', 'ADR', 'ORG']);

/**
 * Properties whose value is a comma-separated list (CATEGORIES, NICKNAME):
 * same rule as above, with `,` as the structural separator.
 */
const COMMA_STRUCTURED = new Set(['CATEGORIES', 'NICKNAME']);

/** Escape each component of a structured value, keeping separators bare. */
export function escapeStructured(value: string, separator: ';' | ','): string {
  return value
    .split(separator)
    .map((part) => escapeValue(part))
    .join(separator);
}

/**
 * Fold one logical line at 75 octets per RFC 2426 §5.8.1 / RFC 6350 §3.2.
 * Folding is byte-aware (UTF-8 octets, never splitting a multi-byte
 * character) and inserts CRLF + a single space as the continuation marker.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(line);
  if (bytes.length <= 75) return line;
  // Walk the string char by char, tracking octet length of the current chunk.
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    // First chunk may hold 75 octets; continuation chunks hold 74 + the space.
    const limit = chunks.length === 0 ? 75 : 74;
    if (currentBytes + chBytes > limit && current !== '') {
      chunks.push(current);
      current = '';
      currentBytes = 0;
    }
    current += ch;
    currentBytes += chBytes;
  }
  if (current !== '') chunks.push(current);
  return chunks.join(`${CRLF} `);
}

function serializeProperty(prop: VCardProperty): string {
  const headParts: string[] = [];
  const name = prop.group ? `${prop.group}.${prop.name}` : prop.name;
  headParts.push(name);
  for (const [key, val] of Object.entries(prop.params)) {
    const joined = Array.isArray(val) ? val.join(',') : val;
    headParts.push(`${key}=${joined}`);
  }
  const head = headParts.join(';');
  // BASE64 payloads are stored verbatim by the parser — never escape them.
  const encodingRaw = prop.params['ENCODING'];
  const encoding = encodingRaw === undefined ? '' : Array.isArray(encodingRaw) ? encodingRaw[0] : encodingRaw;
  const isBase64 = /^base64$/i.test(encoding) || encoding === 'b' || encoding === 'B';
  const value = isBase64
    ? prop.rawValue
    : SEMICOLON_STRUCTURED.has(prop.name)
      ? escapeStructured(prop.value, ';')
      : COMMA_STRUCTURED.has(prop.name)
        ? escapeStructured(prop.value, ',')
        : escapeValue(prop.value);
  return foldLine(`${head}:${value}`);
}

/**
 * Serialize one card. `version` overrides the card's declared version
 * (used by the version toggle); defaults to the card's own version, or
 * `"4.0"` when none is declared. `VERSION` is always emitted first.
 */
export function serializeCard(card: VCard, version?: string): string {
  const v = version ?? (card.version || '4.0');
  const lines: string[] = ['BEGIN:VCARD', `VERSION:${v}`];
  for (const prop of card.properties) {
    if (prop.name === 'VERSION') continue;
    lines.push(serializeProperty(prop));
  }
  lines.push('END:VCARD');
  return lines.join(CRLF) + CRLF;
}

/** Serialize several cards into one `.vcf` document (CRLF throughout). */
export function serializeCards(cards: VCard[], version?: string): string {
  return cards.map((c) => serializeCard(c, version)).join('');
}

/**
 * Build a minimal {@link VCard} from a flat field map (used by the visual
 * builder). Only non-empty values become properties; `N` is assembled from
 * its five components.
 */
export function buildCard(fields: Record<string, string>, version = '4.0'): VCard {
  const props: VCardProperty[] = [];
  const add = (name: string, value: string, params: Record<string, string | string[]> = {}) => {
    if (value.trim() === '') return;
    props.push({ name, params, value, rawValue: value, lineNumber: 0 });
  };
  add('FN', fields.fn ?? '');
  const nParts = [
    fields.nFamily ?? '',
    fields.nGiven ?? '',
    fields.nAdditional ?? '',
    fields.nPrefix ?? '',
    fields.nSuffix ?? '',
  ];
  if (nParts.some((p) => p !== '')) {
    props.push({
      name: 'N',
      params: {},
      value: nParts.join(';'),
      rawValue: nParts.join(';'),
      lineNumber: 0,
    });
  }
  add('NICKNAME', fields.nickname ?? '');
  add('ORG', fields.org ?? '');
  add('TITLE', fields.title ?? '');
  add('ROLE', fields.role ?? '');
  add('TEL', fields.tel ?? '', fields.telType ? { TYPE: fields.telType } : {});
  add('EMAIL', fields.email ?? '', fields.emailType ? { TYPE: fields.emailType } : {});
  add('URL', fields.url ?? '');
  add('ADR', fields.adr ?? '');
  add('BDAY', fields.bday ?? '');
  add('NOTE', fields.note ?? '');
  add('CATEGORIES', fields.categories ?? '');
  return { version, properties: props, warnings: [] };
}
