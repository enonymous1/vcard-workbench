# vCard Workbench

A modern, client-side **vCard (`.vcf`) educational workbench, parser, and generator** — designed for deployment on GitHub Pages. Build contacts visually or edit raw `.vcf`, preview a live contact card with a scannable QR code, inspect multi-contact batches, and learn the spec from an interactive field reference.

![vCard 3.0 / 4.0](https://img.shields.io/badge/vCard-3.0%20%2F%204.0-22D3EE)
![100% client-side](https://img.shields.io/badge/client--side-100%25-818CF8)

## Features

- **Visual Contact Builder** — structured form inputs (name, org, title, phone, email, address, …) with live two-way sync to the raw editor.
- **Raw `.vcf` Code Editor** — line-numbered, editable, with live validation warnings.
- **Interactive Contact Card Preview** — instant QR code rendering for scanning.
- **Batch / Multi-Contact Table** — when a `.vcf` contains multiple `BEGIN:VCARD` blocks, inspect and select each contact.
- **Interactive vCard Field Reference** — click any property to see its RFC 2426 / RFC 6350 rules and jump to its line in the raw editor.
- **Import** — drag-and-drop `.vcf` upload, file picker, clipboard paste, and four realistic presets.
- **Export** — single or batch `.vcf` download (CRLF line endings), one-click "Copy Raw `.vcf`", and "Download QR Code PNG".
- **RFC-compliant parser & validator** — line unfolding, escaped-character handling, `QUOTED-PRINTABLE` decoding, `BASE64` `PHOTO` preservation, unknown `X-*` properties kept without loss, and non-blocking inline warnings (missing `FN`/`VERSION`, malformed `N`, v4-only properties under a v3 header, unsupported versions).

## Privacy

**Everything runs in your browser. There are no network calls, trackers, or analytics, and no user data ever leaves the page.** The app uses a system font stack only — no Google Fonts, no CDN assets — so the zero-external-calls claim stays true even offline.

## vCard 3.0 vs 4.0

The header toggle sets the `VERSION` on export and switches the validation ruleset.

| Area | vCard 3.0 (RFC 2426) | vCard 4.0 (RFC 6350) |
| --- | --- | --- |
| `PHOTO` | `PHOTO;ENCODING=b;TYPE=JPEG:<base64>` | `PHOTO;MEDIATYPE=image/jpeg:<base64>` or a plain URI |
| `BDAY` | Compact `YYYYMMDD` | ISO `YYYY-MM-DD` (partial dates allowed) |
| `TEL` | Plain text number | Prefers `tel:` URI form |
| `GEO` | `GEO:lat;lon` | `GEO:geo:lat,lon` |
| `TZ` | UTC offset or text name | IANA name, e.g. `Europe/London` |
| v4-only properties | — | `KIND`, `GENDER`, `ANNIVERSARY`, `XML`, `FBURL`, `CALURI`, `CALADRURI`, `CAPURI`, `LANGUAGE`, `RELATED` |

Using a v4-only property under a 3.0 header raises a `V4_ONLY_IN_V3` warning. **vCard 2.1 is not supported**: a 2.1 file parses best-effort and raises an explicit `UNSUPPORTED_VERSION` warning, and export always uses 3.0 or 4.0 — never 2.1.

## Prerequisites

- Node.js 24+ and npm 10+

## Development

```bash
npm install
npm run dev        # local dev server with hot reload
npm test           # vitest unit tests (parser + serializer)
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production static build into dist/
npm run preview    # serve the production build locally
```

## Deployment (GitHub Pages)

The site is a static build (`dist/`, relative asset paths via `base: './'` in `vite.config.ts`), so it works at `username.github.io/repo-name/`, under a custom domain, and in local preview with no hardcoded repo name.

1. Create the repository (e.g. `enonymous1/vcard-workbench`) and push `main`.
2. **One-time step:** in the repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main` — `.github/workflows/deploy.yml` runs `test` → `build` → `deploy` as three separate jobs (test gates the build; build uploads the artifact; deploy publishes it).

## Project structure

```
src/
  main.ts                  # UI entry point: state, two-way sync, QR, drag & drop
  style.css                # Tailwind v4 + OLED theme tokens
  lib/
    vcardParser.ts         # multi-contact parser, unfolding, unescaping, validation
    vcardSerializer.ts     # escaping, 75-octet folding, CRLF export
    specReference.ts       # RFC 2426 / RFC 6350 field reference data
    samples.ts             # 4 built-in sample presets
    vcardParser.test.ts    # parser unit tests
    vcardSerializer.test.ts# serializer + round-trip tests
```

## Tech stack

- Vite 7 + TypeScript 5 (strict) + Tailwind CSS v4, vanilla ES modules — no framework, smallest reliable static build.
- `qrcode` for client-side QR generation; `lucide` for icons (bundled, no CDN).
- `vitest` for unit tests.

## Known limitations

- QR codes hold roughly 3 KB of text at the chosen error-correction level. If a contact is too large, the app shows an inline warning instead of silently truncating — shorten the note or remove fields.
- `PHOTO` payloads are preserved verbatim; a photo renders in the preview only when its media type is known (v4 `MEDIATYPE` or a URI).
- `QUOTED-PRINTABLE` values are decoded on import and exported as plain UTF-8 text (vCard 4.0 has no quoted-printable encoding).
