# LinkedIn Page Extractor

A personal Firefox/Chrome extension: one click turns the LinkedIn page you
have open into clean **Markdown** or structured **JSON**, and lets you keep
named **lists** of extracted pages (exportable as JSON or CSV).

It is a quality-of-life tool, not a scraper:

- **No network requests.** Nothing is fetched or sent anywhere. Extension pages
  run with `connect-src 'none'`.
- **No automation.** No scrolling, no clicking "see more", no pagination, no
  other pages or tabs. Expand collapsed sections yourself before clicking.
- **Click-only.** `activeTab` + `scripting`; no host permissions, no
  always-on content scripts. The only background code registers the
  right-click entry.
- **Read-only.** The page's DOM is never modified (cleaning happens on a clone).

See [SPEC.md](SPEC.md) for scope and data schemas and
[DECISIONS.md](DECISIONS.md) for the reasoning behind non-obvious choices.

> LinkedIn's User Agreement lists browser add-ons that copy profiles among
> prohibited tools, even for local use. This is a personal tool, used at your
> own discretion.

## Build

With Nix (Node 22 + web-ext):

```sh
nix develop
npm ci
npm run build        # → dist/firefox and dist/chrome
```

Without Nix: Node 20+ and `npx web-ext` work the same.

## Install

**Firefox** (main target)

1. `npm run build` first.
2. `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**
3. Pick **`dist/firefox/manifest.json`** (not a file at the repo root: the
   source manifest is in `src/` and can't run unbuilt).

Temporary add-ons are removed when Firefox restarts. `npm run run:firefox`
starts a throwaway Firefox profile with the extension loaded (rebuild with
`npm run watch` in another terminal for live reload).

**Chrome**

1. `chrome://extensions` → enable **Developer mode** → **Load unpacked**.
2. Pick the **`dist/chrome`** folder.

## Usage

1. Open a LinkedIn profile, job post (or a job in the search results panel), or
   company page. Expand any "see more" you want included.
2. Click the toolbar button, then **Extract**, or right-click anywhere on the
   page → **Extract this LinkedIn page** (opens the popup and extracts at once).
   On any other site the popup says "Not on LinkedIn" and Extract is disabled.
   - The Markdown is copied to the clipboard right away.
   - **Download .md**, **Copy JSON**, **Download .json** are offered, with a preview.
3. **Add to list**: pick a list or choose "New list…" and type a name. Adding a
   page that is already in the list (same URL) updates it instead of duplicating.
4. Under **Lists**: counts per list, **JSON** / **CSV** export, **Clear**,
   **Delete** (click twice to confirm).

What you get per page type:

| Page | URL | JSON fields |
|------|-----|-------------|
| Profile | `/in/<slug>/` | name, headline, location, current role and company, about, experience[], education[], skills[] |
| Job | `/jobs/view/<id>/`, `/jobs/search/?currentJobId=…` | title, company, location, workplace type, employment type, posted, applicants, description |
| Company | `/company/<slug>/` (best on the **About** tab) | name, tagline, industry, size, headquarters, website, about |
| Anything else | | `raw_text` only |

Every JSON has `page_type`, `url` (canonical, used for dedup), `source_url`,
`extracted_at`, `raw_text` and `warnings`. A field that can't be found is
`null` and listed in `warnings`; nothing is guessed. Markdown and `raw_text`
are always produced, even if every structured selector breaks.

Only the top of each profile section is on the profile page (LinkedIn shows
"Show all 12 experiences" links to sub-pages). Those sub-pages extract as
Markdown + `raw_text`.

## Check that nothing hits the network

Open the devtools Network tab on the LinkedIn page (and on the popup:
right-click the popup → Inspect), clear it, click **Extract**, **Add to list**,
and the exports. No request should appear.

## Tests

```sh
npm test            # vitest + jsdom on synthetic fixtures, plus rule guards
npm run typecheck
npm run lint:firefox
```

`tests/rules.test.ts` bundles the code and fails if network APIs (`fetch`,
XHR, WebSocket, beacons, …) or automation calls (`click()`, `scrollTo`,
`dispatchEvent`) appear in the content script, and checks the manifest
permissions.

### Testing on your own saved pages

Committed fixtures in `tests/fixtures/` are synthetic. To check the extractors
against real LinkedIn markup, save pages (Ctrl+S) into **`fixtures/local/`**,
which is gitignored and must never be committed:

```sh
mkdir -p fixtures/local
# save e.g. profile-long.html, profile-sparse.html, profile-fr.html, job-search.html, company-about.html
npm run test:local
```

The URL of each page is read from a `<name>.url` sidecar file, Chrome's
"saved from url" comment, the canonical link, or the file name prefix
(`profile-`, `job-`, `company-`). Results and warnings are written to
`fixtures/local/out/` for inspection.

## Layout

```
src/manifest.json      MV3 manifest (build adapts it per browser into dist/)
build.mjs              esbuild → dist/firefox, dist/chrome
src/content.ts         injected on click; exposes __lix.run()
src/background.ts      right-click entry only
src/core/              detect (URL → type), text walker, sections, markdown, extract()
src/extractors/        profile, job, company, generic: pure (document) → result
src/lists/             list model (dedup), storage.local wrapper, JSON/CSV export
src/popup/             popup UI
tests/                 vitest + jsdom, synthetic fixtures
```
