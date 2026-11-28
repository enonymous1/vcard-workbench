/**
 * vCard parser — RFC 2426 (vCard 3.0) and RFC 6350 (vCard 4.0).
 *
 * Pure client-side, zero network. Parses multi-contact `.vcf` text into
 * structured {@link VCard} objects, retaining physical line numbers so the
 * UI can highlight a property's line in the raw editor.
 *
 * Supported:
 * - Multi-contact files (split on `BEGIN:VCARD` / `END:VCARD`)
 * - Line unfolding (CRLF or LF followed by a single space or horizontal tab)
 * - Unescaping of `\,`, `\;`, `\\`, `\n` / `\N` on import
 * - `QUOTED-PRINTABLE` decoding; `BASE64` payloads (e.g. `PHOTO`) preserved verbatim
 * - Unknown / custom `X-*` properties preserved without data loss
 *
 * Validation is non-blocking: problems are reported as {@link ValidationWarning}
 * entries on the card, never by throwing on otherwise-parseable input.
 */

/** A single parsed property line, e.g. `TEL;TYPE=work,voice:+1-555-0100`. */
export interface VCardProperty {
  /** Property group prefix, e.g. `item1` in `item1.EMAIL:…` (undefined if none). */
  group?: string;
  /** Upper-case property name, e.g. `FN`, `TEL`, `X-SOCIALPROFILE`. */
  name: string;
  /** Parameters as `NAME → value | values[]` (e.g. `TYPE → ["work","voice"]`). */
  params: Record<string, string | string[]>;
  /** Unescaped, decoded value (for `QUOTED-PRINTABLE` / text properties). */
  value: string;
  /** Raw value as it appeared in the file (still escaped / encoded). */
  rawValue: string;
  /** 1-based physical line number of the first line of this property. */
  lineNumber: number;
}

/** Non-blocking validation finding attached to a parsed card. */
export interface ValidationWarning {
  /** Stable machine-readable code, e.g. `MISSING_FN`. */
  code: string;
  /** Human-readable explanation. */
  message: string;
  /** 1-based physical line number, when the finding is tied to a line. */
  line?: number;
}

/** One parsed vCard (one `BEGIN:VCARD` … `END:VCARD` block). */
export interface VCard {
  /** Declared `VERSION` value (`"3.0"`, `"4.0"`, `"2.1"`, or `""` if absent). */
  version: string;
  /** All properties in file order, excluding `BEGIN`/`END`/`VERSION`. */
  properties: VCardProperty[];
  /** Non-blocking validation warnings for this card. */
  warnings: ValidationWarning[];
}

/** Properties that exist only in vCard 4.0 (RFC 6350), not in 3.0 (RFC 2426). */
export const V4_ONLY_PROPERTIES = new Set([
  'KIND',
  'GENDER',
  'ANNIVERSARY',
  'XML',
  'FBURL',
  'CALURI',
  'CALADRURI',
  'CAPURI',
  'LANGUAGE',
  'RELATED',
]);

/** Versions this parser officially supports. Anything else is best-effort. */
export const SUPPORTED_VERSIONS = new Set(['3.0', '4.0']);

/** Unescape a vCard text value: `\\` → `\`, `\n`/`\N` → newline, `\,` → `,`, `\;` → `;`. */
export function unescapeValue(raw: string): string {
  return raw.replace(/\\(.)/g, (_m, ch: string) => {
    switch (ch) {
      case 'n':
      case 'N':
        return '\n';
      case '\\':
        return '\\';
      case ',':
        return ',';
      case ';':
        return ';';
      default:
        // Unknown escape: keep the character, drop the backslash (lossy but
        // matches common parsers; the raw value is preserved on the property).
        return ch;
    }
  });
}

/**
 * Decode a quoted-printable string (RFC 2045 §6.7).
 * Handles soft line breaks (`=` at end of line) and `=XX` hex escapes.
 * Input is treated as UTF-8 bytes; invalid sequences fall back to latin-1.
 */
export function decodeQuotedPrintable(raw: string): string {
  const bytes: number[] = [];
  // Soft breaks: `=` immediately before CRLF/LF is a continuation, not data.
  const withoutSoftBreaks = raw.replace(/=\r?\n/g, '');
  for (let i = 0; i < withoutSoftBreaks.length; i++) {
    const ch = withoutSoftBreaks[i];
    if (ch === '=' && i + 2 < withoutSoftBreaks.length + 1) {
      const hex = withoutSoftBreaks.slice(i + 1, i + 3);
      if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
        bytes.push(parseInt(hex, 16));
        i += 2;
        continue;
      }
    }
    bytes.push(ch.charCodeAt(0) & 0xff);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder('latin1').decode(new Uint8Array(bytes));
  }
}

interface UnfoldedLine {
  text: string;
  /** 1-based physical line number where this logical line starts. */
  lineNumber: number;
}

/**
 * Unfold continuation lines: a physical line starting with a single space
 * or horizontal tab is appended to the previous logical line (RFC 2426 §5.8.1).
 */
export function unfoldLines(text: string): UnfoldedLine[] {
  const physical = text.split(/\r\n|\n|\r/);
  const out: UnfoldedLine[] = [];
  for (let i = 0; i < physical.length; i++) {
    const line = physical[i];
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1].text += line.slice(1);
    } else {
      out.push({ text: line, lineNumber: i + 1 });
    }
  }
  return out;
}

/** Parse one unfolded property line into a {@link VCardProperty}. Returns null for blank lines. */
export function parsePropertyLine(
  line: UnfoldedLine,
): VCardProperty | null {
  const text = line.text;
  if (text.trim() === '') return null;
  // Split name/params from value on the first unquoted colon.
  let colon = -1;
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (ch === ':' && !inQuotes) {
      colon = i;
      break;
    }
  }
  if (colon === -1) {
    // No value separator: treat the whole line as a bare name with empty value.
    return {
      name: text.trim().toUpperCase(),
      params: {},
      value: '',
      rawValue: '',
      lineNumber: line.lineNumber,
    };
  }
  const head = text.slice(0, colon);
  const rawValue = text.slice(colon + 1);
  const segments = splitParams(head);
  const namePart = segments[0] ?? '';
  const dot = namePart.indexOf('.');
  const group = dot > 0 ? namePart.slice(0, dot) : undefined;
  const name = (dot > 0 ? namePart.slice(dot + 1) : namePart).trim().toUpperCase();

  const params: Record<string, string | string[]> = {};
  for (const seg of segments.slice(1)) {
    const eq = seg.indexOf('=');
    if (eq === -1) {
      params[seg.trim().toUpperCase()] = '';
      continue;
    }
    const key = seg.slice(0, eq).trim().toUpperCase();
    let val = seg.slice(eq + 1).trim();
    if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
      val = val.slice(1, -1);
    }
    const values = val.split(',').map((v) => v.trim());
    params[key] = values.length === 1 ? values[0] : values;
  }

  const encoding = paramValue(params, 'ENCODING');
  const value =
    encoding === 'QUOTED-PRINTABLE'
      ? decodeQuotedPrintable(rawValue)
      : // BASE64 payloads (e.g. PHOTO) are preserved verbatim — decoding them
        // here would lose the exact bytes on re-export.
        unescapeValue(rawValue);

  return { group, name, params, value, rawValue, lineNumber: line.lineNumber };
}

/** Split a `NAME;PARAM=…;PARAM=…` head on semicolons outside double quotes. */
function splitParams(head: string): string[] {
  const parts: string[] = [];
  let current = '';
  let inQuotes = false;
  for (const ch of head) {
    if (ch === '"') inQuotes = !inQuotes;
    if (ch === ';' && !inQuotes) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

/** First value of a parameter, or undefined. */
export function paramValue(
  params: Record<string, string | string[]>,
  key: string,
): string | undefined {
  const v = params[key.toUpperCase()];
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

/** Get the (first) value of a named property on a card, or undefined. */
export function getProperty(card: VCard, name: string): string | undefined {
  return card.properties.find((p) => p.name === name.toUpperCase())?.value;
}

/** Get all values of a named property on a card. */
export function getProperties(card: VCard, name: string): VCardProperty[] {
  return card.properties.filter((p) => p.name === name.toUpperCase());
}

function validateCard(card: VCard, beginLine: number): void {
  const warnings: ValidationWarning[] = card.warnings;
  const version = card.version;
  if (!version) {
    warnings.push({
      code: 'MISSING_VERSION',
      message: 'Missing required VERSION property.',
      line: beginLine,
    });
  } else if (!SUPPORTED_VERSIONS.has(version)) {
    warnings.push({
      code: 'UNSUPPORTED_VERSION',
      message:
        version === '2.1'
          ? 'Unsupported VERSION 2.1 — parsed best-effort. This workbench supports vCard 3.0 and 4.0 only; export will use 3.0 or 4.0, never 2.1.'
          : `Unsupported VERSION ${version} — parsed best-effort. Supported versions are 3.0 and 4.0.`,
      line: beginLine,
    });
  }
  if (!getProperty(card, 'FN')) {
    warnings.push({
      code: 'MISSING_FN',
      message: 'Missing required FN (formatted name) property.',
      line: beginLine,
    });
  }
  for (const nProp of getProperties(card, 'N')) {
    const parts = nProp.rawValue.split(';');
    if (parts.length !== 5) {
      warnings.push({
        code: 'MALFORMED_N',
        message: `N must have exactly 5 semicolon-separated components (Family;Given;Additional;Prefix;Suffix) — found ${parts.length}.`,
        line: nProp.lineNumber,
      });
    }
  }
  if (version === '3.0') {
    for (const prop of card.properties) {
      if (V4_ONLY_PROPERTIES.has(prop.name)) {
        warnings.push({
          code: 'V4_ONLY_IN_V3',
          message: `${prop.name} is a vCard 4.0 (RFC 6350) property used under a vCard 3.0 header — it will be dropped or ignored by strict 3.0 readers.`,
          line: prop.lineNumber,
        });
      }
    }
  }
}

/**
 * Parse a whole `.vcf` document (one or more cards) into {@link VCard}s.
 * Text outside `BEGIN:VCARD` … `END:VCARD` blocks is ignored. A block
 * without a closing `END:VCARD` is still returned, with an `UNCLOSED_CARD`
 * warning, so partially-pasted input is not silently lost.
 */
export function parseVCard(text: string): VCard[] {
  const cards: VCard[] = [];
  const lines = unfoldLines(text);
  let current: VCard | null = null;
  let beginLine = 0;

  for (const line of lines) {
    const upper = line.text.trim().toUpperCase();
    if (upper === 'BEGIN:VCARD') {
      if (current) {
        current.warnings.push({
          code: 'UNCLOSED_CARD',
          message: 'BEGIN:VCARD found before the previous card was closed with END:VCARD.',
          line: line.lineNumber,
        });
        validateCard(current, beginLine);
        cards.push(current);
      }
      current = { version: '', properties: [], warnings: [] };
      beginLine = line.lineNumber;
      continue;
    }
    if (upper === 'END:VCARD') {
      if (current) {
        validateCard(current, beginLine);
        cards.push(current);
        current = null;
      }
      continue;
    }
    if (!current) continue; // ignore preamble / trailing junk
    const prop = parsePropertyLine(line);
    if (!prop) continue;
    if (prop.name === 'VERSION') {
      current.version = prop.value.trim();
    } else {
      current.properties.push(prop);
    }
  }
  if (current) {
    current.warnings.push({
      code: 'UNCLOSED_CARD',
      message: 'Card is missing its closing END:VCARD line.',
      line: beginLine,
    });
    validateCard(current, beginLine);
    cards.push(current);
  }
  return cards;
}
