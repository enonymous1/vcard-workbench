/**
 * vCard Workbench — UI entry point.
 *
 * Single-page workspace, 100% client-side. State lives in one object;
 * the builder form, raw editor, preview, batch table, and QR code all
 * re-render from it. Two-way sync: builder edits re-serialize the selected
 * card; raw-editor edits re-parse the whole document.
 */
import './style.css';
import {
  Cake,
  Check,
  CircleCheck,
  ClipboardPaste,
  ContactRound,
  Copy,
  Download,
  FileDown,
  Globe,
  ImageDown,
  Mail,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  TriangleAlert,
  Upload,
  createIcons,
} from 'lucide';
import QRCode from 'qrcode';
import {
  getProperties,
  getProperty,
  parseVCard,
  type VCard,
} from './lib/vcardParser';
import { buildCard, serializeCard, serializeCards } from './lib/vcardSerializer';
import { FIELD_REFERENCE, type FieldReference } from './lib/specReference';
import { SAMPLES } from './lib/samples';
import { VERSION_EXAMPLES, differingLines } from './lib/versionComparison';
import { ALTERNATIVE_EXAMPLES, ALTERNATIVE_STATUSES } from './lib/alternatives';

type LeftTab = 'builder' | 'raw';
type RightTab = 'preview' | 'batch' | 'reference' | 'versions' | 'alternatives';

interface State {
  cards: VCard[];
  selected: number;
  version: '3.0' | '4.0';
  rawText: string;
  leftTab: LeftTab;
  rightTab: RightTab;
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

/** Builder form fields (id → vCard field key used by buildCard). */
const BUILDER_FIELDS: { id: string; label: string; key: string; placeholder?: string; span?: boolean }[] = [
  { id: 'fn', label: 'Formatted Name (FN) *', key: 'fn', placeholder: 'Ada Lovelace', span: true },
  { id: 'nFamily', label: 'Family Name', key: 'nFamily', placeholder: 'Lovelace' },
  { id: 'nGiven', label: 'Given Name', key: 'nGiven', placeholder: 'Ada' },
  { id: 'nAdditional', label: 'Additional Names', key: 'nAdditional', placeholder: 'Augusta' },
  { id: 'nPrefix', label: 'Prefix', key: 'nPrefix', placeholder: 'Dr.' },
  { id: 'nSuffix', label: 'Suffix', key: 'nSuffix', placeholder: 'PhD' },
  { id: 'nickname', label: 'Nickname', key: 'nickname', placeholder: 'Ada' },
  { id: 'org', label: 'Organization (ORG)', key: 'org', placeholder: 'Analytical Engine Co.' },
  { id: 'title', label: 'Title', key: 'title', placeholder: 'Chief Analytical Officer' },
  { id: 'role', label: 'Role', key: 'role', placeholder: 'Mathematician' },
  { id: 'tel', label: 'Phone (TEL)', key: 'tel', placeholder: '+44 20 7946 0958' },
  { id: 'telType', label: 'Phone Type', key: 'telType', placeholder: 'work,voice' },
  { id: 'email', label: 'Email', key: 'email', placeholder: 'ada@example.com' },
  { id: 'emailType', label: 'Email Type', key: 'emailType', placeholder: 'work' },
  { id: 'url', label: 'Website (URL)', key: 'url', placeholder: 'https://example.com' },
  { id: 'adr', label: 'Address (ADR)', key: 'adr', placeholder: ';;12 St James Sq;London;;SW1Y 4LE;UK', span: true },
  { id: 'bday', label: 'Birthday (BDAY)', key: 'bday', placeholder: '18151210' },
  { id: 'categories', label: 'Categories', key: 'categories', placeholder: 'mathematics,computing' },
  { id: 'note', label: 'Note', key: 'note', placeholder: 'Free-form note…', span: true },
];

const state: State = {
  cards: [],
  selected: 0,
  version: '4.0',
  rawText: '',
  leftTab: 'builder',
  rightTab: 'preview',
};

let suppressRawInput = false;
let suppressBuilderInput = false;

/* ---------------------------------- state --------------------------------- */

function selectedCard(): VCard | undefined {
  return state.cards[state.selected];
}

function loadText(text: string, versionOverride?: '3.0' | '4.0'): void {
  const cards = parseVCard(text);
  state.cards = cards.length > 0 ? cards : [buildCard({}, state.version)];
  state.selected = 0;
  if (versionOverride) state.version = versionOverride;
  else if (cards.length > 0 && cards[0].version === '3.0') state.version = '3.0';
  else if (cards.length > 0 && cards[0].version === '4.0') state.version = '4.0';
  state.rawText = serializeCards(state.cards, state.version);
  renderAll();
}

/** Re-serialize the whole document from the parsed cards (canonical form). */
function refreshRawFromCards(): void {
  state.rawText = serializeCards(state.cards, state.version);
  const editor = $('raw-editor') as HTMLTextAreaElement;
  suppressRawInput = true;
  editor.value = state.rawText;
  suppressRawInput = false;
  updateLineNumbers();
  updateRawStatus();
}

/* --------------------------------- render --------------------------------- */

/**
 * Every icon the app uses (static markup + the dynamic preview rows).
 * lucide 0.545 requires an icons object — bare `createIcons()` throws
 * "Please provide an icons object", and that throw used to abort the
 * whole render after the builder, leaving the preview card and QR blank.
 * Selective imports keep the bundle small (vs. importing all 1,862).
 * The try/catch is a second guard: icon rendering must never again be
 * able to block the preview, batch table, or QR code.
 */
const ICONS = {
  Cake,
  Check,
  CircleCheck,
  ClipboardPaste,
  ContactRound,
  Copy,
  Download,
  FileDown,
  Globe,
  ImageDown,
  Mail,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  TriangleAlert,
  Upload,
};

function refreshIcons(): void {
  try {
    createIcons({ icons: ICONS });
  } catch (err) {
    console.warn('Icon render failed:', err);
  }
}

function renderVersionToggle(): void {
  for (const v of ['3.0', '4.0'] as const) {
    const btn = $(`version-${v === '3.0' ? '30' : '40'}`);
    const active = state.version === v;
    btn.classList.toggle('bg-[#22D3EE]', active);
    btn.classList.toggle('text-black', active);
    btn.classList.toggle('text-zinc-400', !active);
  }
}

function renderTabs(): void {
  const leftMap: Record<LeftTab, string> = { builder: 'tab-builder', raw: 'tab-raw' };
  const rightMap: Record<RightTab, string> = {
    preview: 'tab-preview',
    batch: 'tab-batch',
    reference: 'tab-reference',
    versions: 'tab-versions',
    alternatives: 'tab-alternatives',
  };
  for (const [tab, id] of Object.entries(leftMap) as [LeftTab, string][]) {
    $(id).classList.toggle('active', state.leftTab === tab);
  }
  for (const [tab, id] of Object.entries(rightMap) as [RightTab, string][]) {
    $(id).classList.toggle('active', state.rightTab === tab);
  }
  $('pane-builder').classList.toggle('hidden', state.leftTab !== 'builder');
  $('pane-raw').classList.toggle('hidden', state.leftTab !== 'raw');
  $('pane-raw').classList.toggle('flex', state.leftTab === 'raw');
  $('pane-preview').classList.toggle('hidden', state.rightTab !== 'preview');
  $('pane-batch').classList.toggle('hidden', state.rightTab !== 'batch');
  $('pane-reference').classList.toggle('hidden', state.rightTab !== 'reference');
  $('pane-versions').classList.toggle('hidden', state.rightTab !== 'versions');
  $('pane-alternatives').classList.toggle('hidden', state.rightTab !== 'alternatives');
  $('card-count-badge').textContent =
    state.cards.length === 1 ? '1 contact' : `${state.cards.length} contacts`;
}

function builderFieldValues(card: VCard | undefined): Record<string, string> {
  const v: Record<string, string> = {};
  if (!card) return v;
  const get = (name: string) => getProperty(card, name) ?? '';
  v.fn = get('FN');
  const n = get('N').split(';');
  v.nFamily = n[0] ?? '';
  v.nGiven = n[1] ?? '';
  v.nAdditional = n[2] ?? '';
  v.nPrefix = n[3] ?? '';
  v.nSuffix = n[4] ?? '';
  v.nickname = get('NICKNAME');
  v.org = get('ORG');
  v.title = get('TITLE');
  v.role = get('ROLE');
  const tel = card.properties.find((p) => p.name === 'TEL');
  v.tel = tel?.value ?? '';
  v.telType = tel ? String(tel.params['TYPE'] ?? '') : '';
  const email = card.properties.find((p) => p.name === 'EMAIL');
  v.email = email?.value ?? '';
  v.emailType = email ? String(email.params['TYPE'] ?? '') : '';
  v.url = get('URL');
  v.adr = get('ADR');
  v.bday = get('BDAY');
  v.categories = get('CATEGORIES');
  v.note = get('NOTE');
  return v;
}

function renderBuilder(): void {
  const form = $('builder-form');
  const values = builderFieldValues(selectedCard());
  const multi = state.cards.length > 1;
  form.innerHTML = `
    ${multi ? `<p class="rounded-lg border border-[#818CF8]/40 bg-[#818CF8]/10 px-3 py-2 text-xs text-zinc-300">Batch loaded — editing contact <strong>${state.selected + 1} of ${state.cards.length}</strong>. Pick another row in the Batch tab to edit it.</p>` : ''}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      ${BUILDER_FIELDS.map(
        (f) => `
        <div class="${f.span ? 'sm:col-span-2' : ''}">
          <label class="field-label" for="field-${f.id}">${f.label}</label>
          <input id="field-${f.id}" data-key="${f.key}" class="field-input"
            value="${escapeHtml(values[f.key] ?? '')}"
            placeholder="${escapeHtml(f.placeholder ?? '')}" />
        </div>`,
      ).join('')}
    </div>
    <p class="text-xs text-zinc-500">Fields marked * are required by the spec. Empty fields are omitted on export. The <span class="text-zinc-300">N</span> property is assembled from the five name parts.</p>`;
  // Wire inputs (once per render).
  for (const input of form.querySelectorAll<HTMLInputElement>('input[data-key]')) {
    input.addEventListener('input', () => {
      if (suppressBuilderInput) return;
      onBuilderInput();
    });
  }
}

function onBuilderInput(): void {
  const values: Record<string, string> = {};
  for (const input of document.querySelectorAll<HTMLInputElement>('#builder-form input[data-key]')) {
    values[input.dataset.key as string] = input.value;
  }
  const card = buildCard(values, state.version);
  // Preserve properties the builder does not edit (PHOTO, UID, X-*, …).
  const prev = selectedCard();
  if (prev) {
    const builderNames = new Set([
      'FN', 'N', 'NICKNAME', 'ORG', 'TITLE', 'ROLE', 'TEL', 'EMAIL', 'URL', 'ADR', 'BDAY',
      'NOTE', 'CATEGORIES',
    ]);
    for (const prop of prev.properties) {
      if (!builderNames.has(prop.name)) card.properties.push(prop);
    }
  }
  state.cards[state.selected] = card;
  refreshRawFromCards();
  renderPreview();
  renderBatch();
  renderWarnings();
}

function updateLineNumbers(): void {
  const editor = $('raw-editor') as HTMLTextAreaElement;
  const count = editor.value.split('\n').length;
  $('line-numbers').innerHTML = Array.from(
    { length: count },
    (_, i) => `<span class="block">${i + 1}</span>`,
  ).join('');
}

function updateRawStatus(): void {
  const warnings = state.cards.flatMap((c) => c.warnings).length;
  $('raw-status').textContent =
    `${state.cards.length} contact${state.cards.length === 1 ? '' : 's'} · ` +
    `${state.rawText.split('\n').length} lines · ` +
    (warnings === 0 ? 'no warnings' : `${warnings} warning${warnings === 1 ? '' : 's'}`);
}

function renderWarnings(): void {
  const box = $('warnings');
  const all = state.cards.flatMap((c, i) =>
    c.warnings.map((w) => ({ card: i, ...w })),
  );
  if (all.length === 0) {
    box.innerHTML =
      '<p class="flex items-center gap-1.5 text-xs text-emerald-400"><i data-lucide="circle-check" class="h-3.5 w-3.5"></i>No validation warnings — this document looks clean.</p>';
  } else {
    box.innerHTML = all
      .map(
        (w) => `<p class="flex items-start gap-1.5 py-0.5 text-xs text-amber-300">
          <i data-lucide="triangle-alert" class="mt-0.5 h-3.5 w-3.5 shrink-0"></i>
          <span><strong>${w.card + 1 > 1 ? `Card ${w.card + 1}: ` : ''}${w.code}</strong> — ${escapeHtml(w.message)}${w.line ? ` (line ${w.line})` : ''}</span>
        </p>`,
      )
      .join('');
  }
  refreshIcons();
  updateRawStatus();
}

function photoDataUri(card: VCard): string | undefined {
  const photo = card.properties.find((p) => p.name === 'PHOTO');
  if (!photo) return undefined;
  const mediatype = String(photo.params['MEDIATYPE'] ?? photo.params['TYPE'] ?? '');
  const value = photo.value.trim();
  if (value.startsWith('data:')) return value;
  if (/^https?:\/\//.test(value)) return value;
  // Inline BASE64: only render when we know the media type.
  if (mediatype && /^[A-Za-z0-9+/=]+$/.test(value.replace(/\s/g, ''))) {
    const mime = mediatype.includes('/') ? mediatype : `image/${mediatype.toLowerCase()}`;
    return `data:${mime};base64,${value.replace(/\s/g, '')}`;
  }
  return undefined;
}

function renderPreview(): void {
  const card = selectedCard();
  const box = $('preview-card');
  if (!card) {
    box.innerHTML = '<p class="text-sm text-zinc-500">No contact loaded.</p>';
    return;
  }
  const fn = getProperty(card, 'FN') || '(unnamed contact)';
  const org = getProperty(card, 'ORG') || '';
  const title = getProperty(card, 'TITLE') || '';
  const role = getProperty(card, 'ROLE') || '';
  const photo = photoDataUri(card);
  const rows: { icon: string; label: string; value: string }[] = [];
  for (const tel of getProperties(card, 'TEL')) {
    rows.push({ icon: 'phone', label: `Phone${tel.params['TYPE'] ? ` (${tel.params['TYPE']})` : ''}`, value: tel.value });
  }
  for (const em of getProperties(card, 'EMAIL')) {
    rows.push({ icon: 'mail', label: `Email${em.params['TYPE'] ? ` (${em.params['TYPE']})` : ''}`, value: em.value });
  }
  const url = getProperty(card, 'URL');
  if (url) rows.push({ icon: 'globe', label: 'Website', value: url });
  const adr = getProperty(card, 'ADR');
  if (adr) rows.push({ icon: 'map-pin', label: 'Address', value: adr.split(';').filter(Boolean).join(', ') });
  const bday = getProperty(card, 'BDAY');
  if (bday) rows.push({ icon: 'cake', label: 'Birthday', value: bday });
  const note = getProperty(card, 'NOTE');
  const categories = getProperty(card, 'CATEGORIES');

  box.innerHTML = `
    <div class="overflow-hidden rounded-xl border border-[#1F1F2E] bg-gradient-to-br from-[#0D0D12] via-[#0D0D12] to-[#141428]">
      <div class="h-1.5 bg-gradient-to-r from-[#22D3EE] to-[#818CF8]"></div>
      <div class="p-5">
        <div class="flex items-start gap-4">
          ${photo
            ? `<img src="${escapeHtml(photo)}" alt="Contact photo" class="h-16 w-16 rounded-full border border-[#1F1F2E] object-cover" />`
            : `<span class="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#22D3EE] to-[#818CF8] text-xl font-bold text-black">${escapeHtml(initials(fn))}</span>`}
          <div class="min-w-0">
            <h2 class="truncate text-xl font-bold">${escapeHtml(fn)}</h2>
            ${title ? `<p class="text-sm text-[#22D3EE]">${escapeHtml(title)}</p>` : ''}
            ${role ? `<p class="text-sm text-zinc-400">${escapeHtml(role)}</p>` : ''}
            ${org ? `<p class="text-sm text-zinc-400">${escapeHtml(org)}</p>` : ''}
            <p class="mt-1 text-xs text-zinc-500">vCard ${escapeHtml(card.version || state.version)} · ${state.cards.length > 1 ? `contact ${state.selected + 1} of ${state.cards.length}` : 'single contact'}</p>
          </div>
        </div>
        ${rows.length > 0 ? `<dl class="mt-5 space-y-2.5 border-t border-[#1F1F2E] pt-4">
          ${rows.map((r) => `<div class="flex items-start gap-2.5 text-sm">
            <i data-lucide="${r.icon}" class="mt-0.5 h-4 w-4 shrink-0 text-[#818CF8]"></i>
            <dt class="w-24 shrink-0 text-zinc-500">${escapeHtml(r.label)}</dt>
            <dd class="min-w-0 break-words text-zinc-100">${escapeHtml(r.value)}</dd>
          </div>`).join('')}
        </dl>` : ''}
        ${note ? `<p class="mt-4 rounded-lg bg-[#000000] p-3 text-sm leading-relaxed text-zinc-300">${escapeHtml(note)}</p>` : ''}
        ${categories ? `<p class="mt-3 flex flex-wrap gap-1.5">${categories.split(',').map((c) => `<span class="rounded-full border border-[#1F1F2E] bg-[#000000] px-2 py-0.5 text-xs text-zinc-300">${escapeHtml(c.trim())}</span>`).join('')}</p>` : ''}
      </div>
    </div>`;
  refreshIcons();
  renderQr();
}

function initials(fn: string): string {
  const parts = fn.replace(/[^A-Za-zÀ-ÿ' -]/g, '').split(/\s+/).filter(Boolean);
  return (parts.slice(0, 2).map((p) => p[0]).join('') || '?').toUpperCase();
}

async function renderQr(): Promise<void> {
  const canvas = $('qr-canvas') as HTMLCanvasElement;
  const status = $('qr-status');
  const card = selectedCard();
  if (!card) return;
  const text = serializeCard(card, state.version);
  try {
    // Backing store is 440px even though the canvas displays at 320px:
    // the demo card is 624 chars (QR version 19, 93 modules), so at a
    // 220px backing each module is ~2px and the code is effectively
    // unscannable — jsQR could not decode it, and neither could a phone.
    // At 440px the modules are ~4.5px and the same data decodes cleanly.
    await QRCode.toCanvas(canvas, text, {
      width: 440,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    });
    status.textContent = `QR encodes the full vCard text of the selected contact (${text.length} chars).`;
    status.className = 'max-w-md text-center text-xs text-zinc-500';
  } catch (err) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    status.textContent =
      'This contact is too large to fit in a QR code — QR codes hold roughly 3 KB of text at this error-correction level. Shorten the note or remove fields, then try again. (Nothing was truncated.)';
    status.className = 'max-w-md text-center text-xs text-amber-300';
    console.warn('QR generation failed:', err);
  }
}

function renderBatch(): void {
  const box = $('batch-table');
  if (state.cards.length === 0) {
    box.innerHTML = '<p class="text-sm text-zinc-500">No contacts loaded.</p>';
    return;
  }
  box.innerHTML = `
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <p class="text-sm text-zinc-400">${state.cards.length} contact${state.cards.length === 1 ? '' : 's'} in this file.</p>
      <button id="download-batch-btn" type="button" class="action-btn ml-auto">
        <i data-lucide="download" class="h-4 w-4"></i>Download all as .vcf
      </button>
    </div>
    <div class="overflow-x-auto rounded-lg border border-[#1F1F2E]">
      <table class="w-full text-left text-sm">
        <thead>
          <tr class="border-b border-[#1F1F2E] bg-[#000000] text-xs uppercase tracking-wide text-zinc-500">
            <th class="px-3 py-2">#</th><th class="px-3 py-2">Name</th><th class="px-3 py-2">Organization</th>
            <th class="px-3 py-2">Email</th><th class="px-3 py-2">Phone</th>
            <th class="px-3 py-2">Ver.</th><th class="px-3 py-2">Warnings</th>
          </tr>
        </thead>
        <tbody>
          ${state.cards.map((c, i) => `
            <tr data-index="${i}" class="batch-row cursor-pointer border-b border-[#1F1F2E] last:border-0 transition hover:bg-[#1F1F2E]/40 ${i === state.selected ? 'bg-[#22D3EE]/10' : ''}">
              <td class="px-3 py-2 text-zinc-500">${i + 1}</td>
              <td class="px-3 py-2 font-medium">${escapeHtml(getProperty(c, 'FN') || '(unnamed)')}</td>
              <td class="px-3 py-2 text-zinc-400">${escapeHtml(getProperty(c, 'ORG') || '—')}</td>
              <td class="px-3 py-2 text-zinc-400">${escapeHtml(getProperty(c, 'EMAIL') || '—')}</td>
              <td class="px-3 py-2 text-zinc-400">${escapeHtml(getProperty(c, 'TEL') || '—')}</td>
              <td class="px-3 py-2">${escapeHtml(c.version || '—')}</td>
              <td class="px-3 py-2">${c.warnings.length === 0
                ? '<span class="text-emerald-400">0</span>'
                : `<span class="text-amber-300">${c.warnings.length}</span>`}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="mt-2 text-xs text-zinc-500">Click a row to select that contact for the builder, preview, and QR code.</p>`;
  for (const row of box.querySelectorAll<HTMLTableRowElement>('.batch-row')) {
    row.addEventListener('click', () => {
      state.selected = Number(row.dataset.index);
      renderAll();
    });
  }
  $('download-batch-btn')?.addEventListener('click', downloadVcf);
  refreshIcons();
}

function renderReference(): void {
  const list = $('reference-list');
  list.innerHTML = FIELD_REFERENCE.map(
    (f) => `<button type="button" data-name="${f.name}" class="ref-item flex w-full items-center justify-between rounded-lg border border-[#1F1F2E] bg-[#000000] px-3 py-2 text-left text-sm transition hover:border-[#22D3EE]">
      <span class="font-mono font-semibold text-[#22D3EE]">${f.name}</span>
      <span class="flex items-center gap-2 text-xs text-zinc-500">
        <span>${f.required ? 'required' : 'optional'}</span>
        <span class="rounded px-1.5 py-0.5 ${f.status === 'v4-only' ? 'bg-[#818CF8]/20 text-[#818CF8]' : f.status === 'v3-only' ? 'bg-amber-400/20 text-amber-300' : 'bg-[#1F1F2E] text-zinc-400'}">${f.status === 'both' ? 'v3 + v4' : f.status === 'v3-only' ? 'v3 only' : 'v4 only'}</span>
      </span>
    </button>`,
  ).join('');
  for (const item of list.querySelectorAll<HTMLButtonElement>('.ref-item')) {
    item.addEventListener('click', () => showReferenceDetail(item.dataset.name ?? ''));
  }
}

function showReferenceDetail(name: string): void {
  const ref: FieldReference | undefined = FIELD_REFERENCE.find((f) => f.name === name);
  const detail = $('reference-detail');
  if (!ref) return;
  detail.classList.remove('hidden');
  detail.innerHTML = `
    <h3 class="font-mono text-base font-bold text-[#22D3EE]">${ref.name}</h3>
    <p class="mt-1 text-sm leading-relaxed text-zinc-300">${escapeHtml(ref.description)}</p>
    <dl class="mt-3 space-y-2 text-sm">
      <div><dt class="text-xs font-semibold uppercase tracking-wide text-zinc-500">Syntax</dt><dd class="font-mono text-xs text-zinc-200">${escapeHtml(ref.syntax)}</dd></div>
      <div><dt class="text-xs font-semibold uppercase tracking-wide text-zinc-500">Example</dt><dd class="font-mono text-xs text-zinc-200">${escapeHtml(ref.example)}</dd></div>
      <div><dt class="text-xs font-semibold uppercase tracking-wide text-zinc-500">RFC 2426 vs RFC 6350</dt><dd class="text-zinc-300">${escapeHtml(ref.notes)}</dd></div>
    </dl>`;
  // Highlight the property's line in the raw editor, if present.
  const card = selectedCard();
  const prop = card?.properties.find((p) => p.name === name);
  if (prop && prop.lineNumber > 0) {
    state.leftTab = 'raw';
    renderTabs();
    const editor = $('raw-editor') as HTMLTextAreaElement;
    const lines = editor.value.split('\n');
    const offset = lines.slice(0, prop.lineNumber - 1).join('\n').length + (prop.lineNumber > 1 ? 1 : 0);
    editor.focus();
    editor.setSelectionRange(offset, offset + lines[prop.lineNumber - 1].length);
    editor.scrollTop = Math.max(0, (prop.lineNumber - 4) * 24);
    $('line-numbers').scrollTop = editor.scrollTop;
    flashLine(prop.lineNumber);
  }
}

function flashLine(lineNumber: number): void {
  const gutter = $('line-numbers');
  const spans = gutter.querySelectorAll('span');
  spans.forEach((s) => s.classList.remove('raw-highlight'));
  const target = spans[lineNumber - 1];
  if (target) {
    target.classList.add('raw-highlight');
    window.setTimeout(() => target.classList.remove('raw-highlight'), 2500);
  }
}

function renderVersions(): void {
  const box = $('version-compare');
  const diff = differingLines(VERSION_EXAMPLES);
  box.innerHTML = `
    <p class="mb-3 text-xs leading-relaxed text-zinc-500">
      The same contact — Ada Lovelace — written as vCard 2.1, 3.0, and 4.0.
      Highlighted lines are the ones that differ between versions; everything
      else is the same contact, byte for byte.
      <span class="text-zinc-300">1996 · v2.1 (Versit) → 1998 · v3.0 (RFC 2426) → 2011 · v4.0 (RFC 6350).</span>
      3.0 is still the safest export; 4.0 is the current spec; 2.1 is legacy only.
    </p>
    <div class="space-y-4">
      ${VERSION_EXAMPLES.map((ex) => `
      <section class="overflow-hidden rounded-xl border border-[#1F1F2E] bg-[#000000]">
        <div class="flex flex-wrap items-center gap-2 border-b border-[#1F1F2E] px-4 py-3">
          <h3 class="font-mono text-base font-bold text-[#22D3EE]">vCard ${ex.version}</h3>
          <span class="text-xs text-zinc-500">${ex.year} · ${escapeHtml(ex.spec)}</span>
          <span class="rounded px-1.5 py-0.5 text-xs ${ex.status === 'supported' ? 'bg-emerald-400/20 text-emerald-300' : 'bg-amber-400/20 text-amber-300'}">${ex.status === 'supported' ? 'supported' : 'best-effort only'}</span>
          <button type="button" data-load-version="${ex.id}" class="action-btn ml-auto">
            <i data-lucide="download" class="h-4 w-4"></i>Load ${ex.version} into the editor
          </button>
        </div>
        <p class="px-4 pt-3 text-sm text-zinc-300">${escapeHtml(ex.blurb)}</p>
        <ul class="list-disc space-y-1 px-4 py-2 pl-8 text-xs leading-relaxed text-zinc-400">
          ${ex.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
        </ul>
        <pre class="overflow-x-auto border-t border-[#1F1F2E] p-4 font-mono text-[12px] leading-5">${ex.vcf
          .split(/\r\n|\n/)
          .filter((l) => l !== '')
          .map((line) =>
            diff.has(line)
              ? `<span class="block rounded bg-amber-400/15 px-1 text-amber-200">${escapeHtml(line)}</span>`
              : `<span class="block px-1 text-zinc-300">${escapeHtml(line)}</span>`,
          )
          .join('')}</pre>
      </section>`).join('')}
    </div>`;
  for (const btn of box.querySelectorAll<HTMLButtonElement>('[data-load-version]')) {
    btn.addEventListener('click', () => {
      const ex = VERSION_EXAMPLES.find((v) => v.id === btn.dataset.loadVersion);
      if (!ex) return;
      // 2.1 loads best-effort (parser warns UNSUPPORTED_VERSION); 3.0/4.0
      // load normally and set the version toggle to match.
      loadText(ex.vcf, ex.id === '2.1' ? undefined : ex.id);
      state.leftTab = 'raw';
      renderTabs();
    });
  }
  refreshIcons();
}

function renderAlternatives(): void {
  const box = $('alternative-compare');
  box.innerHTML = `
    <p class="mb-3 text-xs leading-relaxed text-zinc-500">
      The same contact — Ada Lovelace — in the four formats that are real
      serializations of contact data. These are <span class="text-zinc-300">read-only examples</span>:
      the workbench parses, builds, and exports vCard only, and nothing here
      loads into the editor. The question each one answers is the same —
      <span class="text-zinc-300">why does vCard still win?</span> — and the
      answer is in the shapes below: JSON is easier to parse, XML is verbose,
      and MECARD is smaller but drops everything a QR code does not need.
    </p>
    <div class="space-y-4">
      ${ALTERNATIVE_EXAMPLES.map((ex) => `
      <section class="overflow-hidden rounded-xl border border-[#1F1F2E] bg-[#000000]">
        <div class="flex flex-wrap items-center gap-2 border-b border-[#1F1F2E] px-4 py-3">
          <h3 class="font-mono text-base font-bold text-[#22D3EE]">${escapeHtml(ex.name)}</h3>
          <span class="text-xs text-zinc-500">${ex.year} · ${escapeHtml(ex.spec)}</span>
          <span class="rounded bg-[#1F1F2E] px-1.5 py-0.5 text-xs text-zinc-300">${escapeHtml(ex.status)}</span>
          <button type="button" data-copy-alt="${ex.id}" class="action-btn ml-auto">
            <i data-lucide="copy" class="h-4 w-4"></i>Copy ${escapeHtml(ex.name)}
          </button>
        </div>
        <p class="px-4 pt-3 text-sm text-zinc-300">${escapeHtml(ex.blurb)}</p>
        <ul class="list-disc space-y-1 px-4 py-2 pl-8 text-xs leading-relaxed text-zinc-400">
          ${ex.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
        </ul>
        <pre class="overflow-x-auto border-t border-[#1F1F2E] p-4 font-mono text-[12px] leading-5 text-zinc-300">${escapeHtml(ex.text)}</pre>
        <p class="border-t border-[#1F1F2E] px-4 py-2 text-right text-xs text-zinc-600">${ex.text.length} characters</p>
      </section>`).join('')}
    </div>
    <h3 class="mb-2 mt-6 text-sm font-semibold text-zinc-200">The rest of the field — status only, no full example</h3>
    <div class="overflow-x-auto rounded-lg border border-[#1F1F2E]">
      <table class="w-full text-left text-sm">
        <thead>
          <tr class="border-b border-[#1F1F2E] bg-[#000000] text-xs uppercase tracking-wide text-zinc-500">
            <th class="px-3 py-2">Format</th><th class="px-3 py-2">Era</th>
            <th class="px-3 py-2">Serialization</th><th class="px-3 py-2">Status</th>
            <th class="px-3 py-2">Why it is (or is not) here</th>
          </tr>
        </thead>
        <tbody>
          ${ALTERNATIVE_STATUSES.map((s) => `
            <tr class="border-b border-[#1F1F2E] align-top last:border-0">
              <td class="px-3 py-2 font-medium">${escapeHtml(s.name)}</td>
              <td class="px-3 py-2 text-zinc-400">${escapeHtml(s.era)}</td>
              <td class="px-3 py-2 text-zinc-400">${escapeHtml(s.serialization)}</td>
              <td class="px-3 py-2 text-zinc-300">${escapeHtml(s.status)}</td>
              <td class="px-3 py-2 text-xs leading-relaxed text-zinc-400">${escapeHtml(s.note)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  for (const btn of box.querySelectorAll<HTMLButtonElement>('[data-copy-alt]')) {
    btn.addEventListener('click', async () => {
      const ex = ALTERNATIVE_EXAMPLES.find((a) => a.id === btn.dataset.copyAlt);
      if (!ex) return;
      try {
        await navigator.clipboard.writeText(ex.text);
        const original = btn.innerHTML;
        btn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i>Copied!';
        refreshIcons();
        window.setTimeout(() => {
          btn.innerHTML = original;
          refreshIcons();
        }, 1500);
      } catch {
        // Clipboard unavailable: nothing to fall back to for a read-only
        // example, so leave the text visible for manual selection.
      }
    });
  }
  refreshIcons();
}

function renderAll(): void {
  renderVersionToggle();
  renderTabs();
  renderBuilder();
  const editor = $('raw-editor') as HTMLTextAreaElement;
  suppressRawInput = true;
  editor.value = state.rawText;
  suppressRawInput = false;
  updateLineNumbers();
  renderWarnings();
  renderPreview();
  renderBatch();
  renderReference();
  renderVersions();
  renderAlternatives();
  refreshIcons();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* --------------------------------- actions -------------------------------- */

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadVcf(): void {
  const text = serializeCards(state.cards, state.version);
  downloadBlob(new Blob([text], { type: 'text/vcard;charset=utf-8' }), 'contacts.vcf');
}

function downloadQr(): void {
  const canvas = $('qr-canvas') as HTMLCanvasElement;
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, 'vcard-qr.png');
  }, 'image/png');
}

async function copyRaw(): Promise<void> {
  try {
    await navigator.clipboard.writeText(state.rawText);
    const btn = $('copy-raw-btn');
    const original = btn.innerHTML;
    btn.innerHTML = '<i data-lucide="check" class="h-4 w-4"></i>Copied!';
    refreshIcons();
    window.setTimeout(() => {
      btn.innerHTML = original;
      refreshIcons();
    }, 1500);
  } catch {
    // Clipboard API unavailable (e.g. non-secure context): select the text instead.
    const editor = $('raw-editor') as HTMLTextAreaElement;
    state.leftTab = 'raw';
    renderTabs();
    editor.focus();
    editor.select();
  }
}

function setVersion(version: '3.0' | '4.0'): void {
  state.version = version;
  // Re-serialize under the new version and re-validate against its ruleset.
  const text = serializeCards(state.cards, version);
  state.cards = parseVCard(text);
  state.rawText = text;
  renderAll();
}

/* ---------------------------------- wiring -------------------------------- */

function wire(): void {
  // Tabs
  $('tab-builder').addEventListener('click', () => { state.leftTab = 'builder'; renderTabs(); });
  $('tab-raw').addEventListener('click', () => { state.leftTab = 'raw'; renderTabs(); });
  $('tab-preview').addEventListener('click', () => { state.rightTab = 'preview'; renderTabs(); });
  $('tab-batch').addEventListener('click', () => { state.rightTab = 'batch'; renderTabs(); });
  $('tab-reference').addEventListener('click', () => { state.rightTab = 'reference'; renderTabs(); });
  $('tab-versions').addEventListener('click', () => { state.rightTab = 'versions'; renderTabs(); });
  $('tab-alternatives').addEventListener('click', () => { state.rightTab = 'alternatives'; renderTabs(); });

  // Version toggle
  $('version-30').addEventListener('click', () => setVersion('3.0'));
  $('version-40').addEventListener('click', () => setVersion('4.0'));

  // Sample dropdown
  const select = $('sample-select') as HTMLSelectElement;
  for (const s of SAMPLES) {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.label;
    opt.title = s.description;
    select.appendChild(opt);
  }
  select.addEventListener('change', () => {
    const sample = SAMPLES.find((s) => s.id === select.value);
    if (sample) loadText(sample.vcf);
    select.value = '';
  });

  // Reset
  $('reset-btn').addEventListener('click', () => {
    state.version = '4.0';
    loadText(SAMPLES[0].vcf, '4.0');
  });

  // File picker
  const fileInput = $('file-input') as HTMLInputElement;
  $('upload-btn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    loadText(await file.text());
    fileInput.value = '';
  });

  // Clipboard paste
  $('paste-btn').addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) loadText(text);
    } catch {
      state.leftTab = 'raw';
      renderTabs();
      ($('raw-editor') as HTMLTextAreaElement).focus();
    }
  });

  // Raw editor: live two-way sync + line numbers
  const editor = $('raw-editor') as HTMLTextAreaElement;
  editor.addEventListener('input', () => {
    if (suppressRawInput) return;
    state.rawText = editor.value;
    updateLineNumbers();
    state.cards = parseVCard(editor.value);
    if (state.cards.length === 0) state.cards = [buildCard({}, state.version)];
    state.selected = Math.min(state.selected, state.cards.length - 1);
    renderBuilder();
    renderPreview();
    renderBatch();
    renderWarnings();
  });
  editor.addEventListener('scroll', () => {
    $('line-numbers').scrollTop = editor.scrollTop;
  });

  // Export / copy / QR
  $('copy-raw-btn').addEventListener('click', () => void copyRaw());
  $('download-vcf-btn').addEventListener('click', downloadVcf);
  $('download-qr-btn').addEventListener('click', downloadQr);

  // Drag & drop anywhere on the page
  const overlay = $('drop-overlay');
  let dragDepth = 0;
  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    overlay.classList.remove('hidden');
    overlay.classList.add('grid');
  });
  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      overlay.classList.add('hidden');
      overlay.classList.remove('grid');
    }
  });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    overlay.classList.add('hidden');
    overlay.classList.remove('grid');
    const file = e.dataTransfer?.files?.[0];
    if (file) loadText(await file.text());
  });
}

function init(): void {
  wire();
  loadText(SAMPLES[0].vcf, '4.0');
}

init();
