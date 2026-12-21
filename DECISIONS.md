# Decisions

Non-obvious choices and why. Newest at the bottom.

1. **esbuild + a hand-written manifest, not WXT.** The reference project
   (gmail-thread-extract) uses WXT. WXT is convenient but brings a dev server,
   its own manifest generator and a larger dependency tree. We have three entry
   points and no background script, so a 60-line esbuild script is easier to audit
   against the "no network, no remote code" rule.

2. **No content_scripts; no background script except the menu (see #21).** The reference injects an
   always-on content script and a floating button into Gmail. Both break our
   rules (R3 click-only, R4 read-only). We inject `content.js` with
   `scripting.executeScript` from the popup, only when you click Extract.

3. **Two-step injection.** `executeScript({files})` defines `globalThis.__lix`
   in the extension's isolated world (invisible to the page), then
   `executeScript({func: () => __lix.run()})` returns the result. This avoids
   relying on "the last statement's value" of a bundled file, which differs in
   subtle ways between browsers.

4. **Thin `browser`/`chrome` wrapper instead of webextension-polyfill.** In
   MV3 both Firefox's `browser.*` and Chrome's `chrome.*` return promises for
   every API we use (tabs, scripting, storage, downloads). A one-line
   `globalThis.browser ?? globalThis.chrome` is enough, and saves a dependency.

5. **Two build outputs (`dist/firefox`, `dist/chrome`).** Same code; the Chrome
   manifest drops `browser_specific_settings` so Chrome shows no warning.

6. **Own text walker instead of `innerText`.** jsdom does not implement
   `innerText`, and `innerText` on a detached clone ignores layout anyway. `textOf`
   inserts line breaks at block elements and skips `visually-hidden`/`sr-only`
   (LinkedIn renders most text twice: an `aria-hidden` visible copy and a
   screen-reader copy). Consecutive duplicate lines are collapsed as a second guard.
   `visually-hidden` is a conventional accessibility class, not a generated one.

7. **`document.title` as a fallback** for profile name, job title/company and
   company name. LinkedIn titles follow `Name | LinkedIn` patterns and survive
   redesigns better than markup.

8. **Job search panel scoping.** On `/jobs/search/` the page holds the results
   list and the details panel. The extractor finds the description (`#job-details`
   or the "About the job" heading) and walks up to the nearest ancestor that also
   contains the title heading, so list cards on the left are not mixed in. The
   Markdown root on that page is the panel too, not all of `main`.
   `/jobs/collections/` (recommended jobs) has the same panel and is treated the same.

9. **CSP `connect-src 'none'`** on extension pages: a belt-and-braces guarantee
   that the popup cannot make network requests even by mistake.

10. **`downloads` permission** for `.md`/`.json`/`.csv` files. Anchor-click
    downloads from a Firefox popup are unreliable (the popup can close first).
    `downloads.download` with a `blob:` URL is local and needs no network. Falls
    back to an anchor click if the API is missing.

11. **`unlimitedStorage` permission.** Each list item carries `raw_text`
    (often 5-30 KB). Chrome's default `storage.local` quota is 10 MB, which a few
    hundred items could hit.

12. **Canonical URL as the dedup key**: query and hash stripped; a job opened in
    the search panel and on its own page map to the same `/jobs/view/<id>/`.

13. **Two-click confirm** for Clear/Delete in the popup, because `confirm()`
    does not work in Firefox popups.

14. **Job chips stay in the Markdown.** Buttons are normally stripped, but on
    job pages the workplace type, employment type and salary are rendered as
    buttons. There, buttons are kept unless their text is a known action label
    (Apply, Save, Postuler, ...).

15. **`<span aria-hidden="true">` is a line.** LinkedIn puts each visible text
    fragment in such a span (next to its screen-reader copy) and stacks them
    with CSS. Without layout (jsdom, detached clones) they would run together,
    so the text walker and the Markdown cleaner treat them as blocks.

16. **Logo alt text is dropped** from entity lines ("Acme logo").

17. **CSV details.** UTF-8 BOM so spreadsheet apps read French accents
    correctly; CRLF line endings (RFC 4180); cells starting with `=`, `+`, `-`,
    `@` get a leading `'` so a crafted headline cannot run as a formula when the
    CSV is opened in a spreadsheet.

18. **List storage is injectable** (`listStore(area)`), so the dedup/update
    logic is unit-tested without a browser. The popup passes `storage.local`.

19. **How this was verified.** Unit tests (jsdom) on synthetic fixtures; a
    real Chromium run (Playwright, not committed, to keep dependencies minimal)
    loading `dist/chrome` and calling the same `scripting.executeScript` pair as
    the popup on fixture pages served at linkedin.com URLs: results matched the
    unit tests, the DOM was byte-identical afterwards, and zero requests were made
    during extraction. Firefox: `web-ext lint` is clean; it was not driven in a
    real Firefox here.

20. **No `flake.lock` committed yet.** It was generated against a mirror in
    the build sandbox; the first `nix develop` on your machine writes the real one.

21. **Right-click menu = a tiny background script that opens the popup.**
    Requested after M5. A context menu needs background code: an event page in
    Firefox (`background.scripts`), a service worker in Chrome (the build writes
    the right key per browser). On click it sets `autoExtractAt` in
    `storage.local` and calls `action.openPopup()`; the popup sees the fresh flag
    and extracts. Opening the popup (rather than extracting in the background)
    keeps one code path, keeps clipboard access in a focused extension page, and
    shows the result and "Add to list". `openPopup()` is called before any
    `await` because Firefox only allows it inside the user-action handler. The
    entry uses `documentUrlPatterns` for linkedin.com, which filters where it
    appears but grants no access.

22. **The source manifest lives in `src/manifest.json`.** It used to be at the
    repo root, where Firefox's "Load Temporary Add-on" happily loaded it, but
    `popup.html` is only in `dist/`, so the popup was an empty box. Now the only
    loadable manifests are `dist/firefox/manifest.json` and `dist/chrome/manifest.json`.

23. **Verified in Firefox 162 (headless, via geckodriver):** the popup renders,
    the "Not on LinkedIn" state shows, and the two-step `executeScript`
    injection returns results. In Chromium: the menu entry is registered and
    `action.openPopup` exists. The right-click → popup hand-off itself could not
    be clicked headlessly.

24. **Right-click copies directly; the popup extracts on open.** Asked for a
    faster trigger. The menu now has Copy as JSON / Copy as Markdown, which
    extract and copy without the popup, with a ✓ (or !) badge on the toolbar
    button as feedback (hover it for details). Since opening the popup is
    already a click on that tab, the popup no longer waits for an Extract
    click; it reads the page at once, without touching the clipboard. This
    replaces the "open popup + flag" hand-off from #21.

25. **Clipboard from the background is per browser, chosen at build time.**
    Firefox's event page has a DOM and `clipboardWrite` lets it call
    `navigator.clipboard.writeText` (verified in Firefox 162). Chrome's service
    worker has no clipboard, so it uses an offscreen document (`offscreen`
    permission, Chrome manifest only) that copies with a hidden textarea; it
    never sees the LinkedIn page. The build aliases `#clipboard` to the right
    file so neither browser ships the other's code.

26. **Profile name heading may be an h2.** A real profile showed the name as
    `h2`. The top card is now anchored on an h1, or else on the heading whose
    text equals the name in `document.title`.
