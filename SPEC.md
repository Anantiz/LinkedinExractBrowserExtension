# LinkedIn Page Extractor: Specification

A personal browser extension (Firefox first, Chrome second) that turns the
LinkedIn page you already have open into clean Markdown or structured JSON, on
one click, and lets you keep named lists of extracted pages.

It is a quality-of-life tool, **not a scraper**. It only reads the DOM your
browser already rendered, at the moment you click.

## 1. Hard rules

These are non-negotiable. Every change is checked against them.

| # | Rule | How it is enforced |
|---|------|--------------------|
| R1 | **No network requests.** No `fetch`, XHR, WebSocket, beacons, LinkedIn internal APIs, analytics or remote code. | No code path makes one. Extension pages ship a CSP with `connect-src 'none'`. A test scans the built bundles for network APIs. |
| R2 | **No automation.** No auto-scroll, auto-clicking "see more", pagination, visiting other pages or background tabs. | Extractors are pure functions over a `Document`. Nothing dispatches events, scrolls or navigates. |
| R3 | **Runs only on click** (toolbar button or right-click menu). `activeTab` + `scripting`. No host permissions, no always-on content scripts. The only background code is an event page / service worker that registers the right-click entry. | `src/manifest.json` has no `host_permissions` and no `content_scripts`. A test checks the background registers no page listeners. |
| R4 | **Read-only.** Never changes the page's DOM or appearance. | Cleaning happens on a detached clone. A test asserts the document serializes identically before and after extraction. |
| R5 | **Personal use**, not published to any store. | No store assets, no update URL. |
| R6 | **No real profile data in the repo.** Committed fixtures are synthetic. Real saved pages live in `fixtures/local/`, which is gitignored. | `.gitignore`. |

Out of scope unless asked: anything not listed in section 3.

## 2. Architecture

```
popup (extension page)                 active tab (isolated world)
──────────────────────                 ───────────────────────────
click "Extract"
  └─ scripting.executeScript(files: content.js)   ──►  defines globalThis.__lix
  └─ scripting.executeScript(func: __lix.run())   ──►  extract(document, location.href)
                                                  ◄──  ExtractionResult (plain object)
  copy / download / add to list
  storage.local (lists)
```

Right-click → **LinkedIn Extractor** (shown only on linkedin.com):
**Copy as JSON** / **Copy as Markdown** run the same two-step injection from
the background and copy the result (Firefox: the event page's clipboard;
Chrome: an offscreen extension page), then flash a ✓ badge on the toolbar
button. **Open extractor…** opens the popup. The menu click grants `activeTab`
like the toolbar button.

The popup extracts as soon as it opens on a LinkedIn tab (opening it is the click).

On open, the popup reads the active tab's URL (visible thanks to `activeTab`):
not LinkedIn → "Not on LinkedIn" and Extract is disabled; otherwise it names
the detected page type.

### Module contracts

| Module | Contract |
|--------|----------|
| `src/core/detect.ts` | `detectPage(url: string): { type: PageType; canonicalUrl: string }`. Pure, URL only. |
| `src/core/text.ts` | `textOf(el)`, `linesOf(el)`: layout-free text with block-level line breaks, skips screen-reader duplicates. Works in jsdom and browsers. |
| `src/core/sections.ts` | `findSection(doc, id, labels)`: section by id anchor, then by heading text (EN + FR). |
| `src/extractors/profile.ts` | `extractProfile(doc: Document, url: string): ProfileResult` |
| `src/extractors/job.ts` | `extractJob(doc: Document, url: string): JobResult` |
| `src/extractors/company.ts` | `extractCompany(doc: Document, url: string): CompanyResult` |
| `src/extractors/generic.ts` | `extractGeneric(doc, url): GenericResult` (raw_text only) |
| `src/core/markdown.ts` | `toMarkdown(root: Element, meta): string`. Clones, cleans, converts with Turndown. |
| `src/core/extract.ts` | `extract(doc, url): ExtractionResult`. Never throws: every extractor failure degrades to `GenericResult` + warning, and Markdown always comes from `main` or `body`. |
| `src/lists/storage.ts` | `getLists`, `addToList(name, item)`, `clearList`, `deleteList`. Dedup by `url`. |
| `src/lists/export.ts` | `toJSON(list)`, `toCSV(list)`. Pure. |
| `src/popup/*` | UI only. No extraction logic. |
| `src/background.ts` | Right-click menu only: Copy as JSON / Markdown, Open extractor. |
| `src/inject.ts` | `extractTab(tabId)`: the two-step injection, shared by popup and menu. |
| `src/clipboard.{firefox,chrome}.ts` | Background clipboard per browser (picked by the build). |
| `src/offscreen.*` | Chrome only: hidden page that performs the copy for the service worker. |
| `src/core/menu.ts` | `isLinkedIn(url)`, menu ids. |

All extractors are pure: `(document) => result`, no side effects, no DOM writes.

## 3. Features

1. **Extract as Markdown (any page).** Root = `main`, fallback `body`. On a
   job search page, the root is the job details panel. Clean a clone (strip
   nav, header, footer, aside, buttons, forms, scripts, images, svg, screen-reader
   duplicates, "People also viewed"-style sections, "Show all" links), convert with
   Turndown, copy to the clipboard. A `.md` download is offered.
2. **Extract as JSON**, by page type from the URL (schemas in section 4).
3. **Lists.** Append the JSON to a named list in `storage.local`. The popup shows
   lists with counts. Export a list as JSON or CSV. Clear or delete a list.
   Re-adding the same URL updates the entry in place.
4. **Right-click menu** on LinkedIn pages: Copy as JSON, Copy as Markdown (no popup), Open extractor.
5. **"Not on LinkedIn"** message in the popup when the active tab is not linkedin.com.
6. *Later, not yet built:* notes and tags on add, keyboard shortcut.

## 4. Data schemas

Every result shares:

```ts
interface BaseResult {
  page_type: "profile" | "job" | "company" | "unknown"
  url: string            // canonical URL (section 5); the dedup key
  source_url: string     // the exact address bar URL at extraction time
  extracted_at: string   // ISO 8601
  raw_text: string       // text of the extraction root; always present
  warnings: string[]     // one entry per field that could not be found
}
```

Missing fields are `null` (or `[]` for lists where the section exists but is
empty), never guessed. A field that could not be found adds a warning.

### Profile (`/in/<slug>/`)

```ts
interface ProfileResult extends BaseResult {
  page_type: "profile"
  name: string | null
  headline: string | null
  location: string | null
  current_role: string | null
  current_company: string | null
  about: string | null
  experience: Array<{
    title: string | null
    company: string | null
    dates: string | null        // as displayed, e.g. "Jan 2020 - Present · 4 yrs"
    location: string | null
    description: string | null
  }>
  education: Array<{
    school: string | null
    degree: string | null
    dates: string | null
    description: string | null
  }>
  skills: string[] | null       // null when the section is not on the page
  profile_url: string           // same as url
}
```

### Job post (`/jobs/view/<id>/`, and the panel on `/jobs/search/?currentJobId=<id>` or `/jobs/collections/...?currentJobId=<id>`)

```ts
interface JobResult extends BaseResult {
  page_type: "job"
  job_id: string | null
  title: string | null
  company: string | null
  location: string | null
  workplace_type: string | null   // On-site | Hybrid | Remote (as displayed, EN or FR)
  employment_type: string | null  // Full-time, Part-time, Contract, ... (as displayed)
  posted: string | null           // as displayed, e.g. "2 weeks ago"
  applicants: string | null       // as displayed, e.g. "Over 100 applicants"
  description: string | null
}
```

### Company (`/company/<slug>/` and its tabs, best on `/about/`)

```ts
interface CompanyResult extends BaseResult {
  page_type: "company"
  name: string | null
  tagline: string | null
  industry: string | null
  size: string | null
  headquarters: string | null
  website: string | null
  about: string | null
}
```

### Unknown (any other page)

`BaseResult` with `page_type: "unknown"`.

## 5. Page detection and canonical URLs

| URL | Type | Canonical |
|-----|------|-----------|
| `/in/<slug>/` | profile | `https://www.linkedin.com/in/<slug>/` |
| `/jobs/view/<id>/` | job | `https://www.linkedin.com/jobs/view/<id>/` |
| `/jobs/search/…?currentJobId=<id>`, `/jobs/collections/…?currentJobId=<id>` | job | `https://www.linkedin.com/jobs/view/<id>/` |
| `/company/<slug>/` and `/company/<slug>/<tab>/` | company | `https://www.linkedin.com/company/<slug>/` |
| anything else | unknown | URL without query or hash |

Profile sub-pages such as `/in/<slug>/details/experience/` are `unknown`
(Markdown + `raw_text` still work).

## 6. Selector strategy

LinkedIn scrambles class names, so **no selector uses a generated class name**.
In order of preference:

1. Stable structure: `h1`, section id anchors (`#about`, `#experience`,
   `#education`, `#skills`, `#job-details`), `aria-label`, semantic `data-*`,
   `time`, link patterns (`/company/`, `/school/`, `/jobs/view/`), `dl`/`dt`/`dd`.
2. Text anchors: sections found by heading text, EN and FR.
3. Fallback: section-level text; `document.title` for names and titles.

The only class names referenced are the non-generated accessibility helpers
`visually-hidden` / `sr-only`, used to skip screen-reader duplicates of visible text.

## 7. Lists storage

`storage.local` key `lists`:

```ts
type Lists = Record<string, {
  name: string
  created_at: string
  updated_at: string
  items: ExtractionJSON[]   // dedup key: item.url
}>
```

CSV export: one row per item, one column per top-level field (union over the
list). Arrays and objects are JSON-encoded in their cell. `raw_text` and
`warnings` are left out of the CSV (they stay in the JSON export).

## 8. Milestones

- **M0** Scaffold loads in Firefox via `about:debugging`; popup button logs the page URL.
- **M1** Markdown extraction on any LinkedIn page: clipboard + `.md` download.
- **M2** Profile JSON, tested on 3 saved profiles (long, sparse, French).
- **M3** Job post JSON: standalone page and search side panel.
- **M4** Lists in `storage.local`, JSON + CSV export, dedup by URL.
- **M5** Company JSON.
- **Done:** works in Firefox and Chrome, tests pass, README covers install and
  usage, no requests in the Network tab when extracting.
