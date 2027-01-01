# Test Report

All numbers below were actually measured by running the commands shown, not
estimated. Where something was not tested, it says so explicitly rather than
guessing.

## Automated test suite

```
npm test
```

Ran via `node --test` (Node v24.13.0). Latest full run:

```
ℹ tests 63
ℹ suites 0
ℹ pass 63
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1885.2021
```

Breakdown by file:

| File                       | What it covers                                                        | Tests |
| --------------------------- | ---------------------------------------------------------------------- | ----- |
| `tests/vague.test.js`       | Vague-word detection: substring exactness, phrase-over-word preference, case handling | 7 |
| `tests/checklist.test.js`   | The 7 required categories, keyword matching, missing-question presence | 5 |
| `tests/sorter.test.js`      | Splitting, concrete-fact detection, labelling, the exact-substring quote invariant across every fixture, template `extraCategories` behaviour, the two category-attribution regression tests | 17 |
| `tests/brief.test.js`       | Brief sections, "To be confirmed" fallback, additional notes, template sections | 4 |
| `tests/questions.test.js`   | Ranking order, one-decision-per-question, template category ranking   | 4 |
| `tests/export.test.js`      | Markdown/plain-text rendering                                          | 3 |
| `tests/links.test.js`       | Token/owner-key creation, hashing, expiry, answer merging, purge, view redaction | 7 |
| `tests/aiParse.test.js`     | Response parsing (bare/fenced/wrapped JSON), quote-substring validation, mocked provider call, real-failure path | 10 |
| `tests/server.test.js`      | Static file serving, path-traversal guard, both `/api/ai-parse` paths, full client-link lifecycle (create/read/answer/owner-read/delete), 404/400 cases | 6 |

**Total: 63 tests, 0 failures.**

The single most load-bearing test is `tests/sorter.test.js`'s *"every item's
quote is an exact substring of the pasted input, for every fixture"* - this is
the automated enforcement of the "never invent a source quote" non-negotiable,
checked against all 14 fixtures and every item (118 items total) each produces,
not just a hand-picked example.

## Manual accuracy review of the 14 fixture requests

`tests/fixtures/requests.json` has 14 varied requests. I ran all 14 through
`sortRequest()` directly and read every generated item by hand (not through
the UI - see "Not tested" below) to judge whether its status and category
were sensible. This is a subjective manual review against my own reading of
each request, not a validated ground-truth benchmark with independent
labelling - treat the number below as "defects found by one careful read",
not as a statistically rigorous accuracy metric.

- **Total items generated across all 14 fixtures: 118.**
- **Quote exactness: 118/118 (100%)** - enforced automatically by the test
  above, not just read by eye.
- **Label/category correctness (manual judgment): 117/118 reasonable, 1 clear
  mislabel found.**

### The one remaining known mislabel

`"I will provide all the photos and text myself. We need 3 pages: Home,
About, Contact."` (fixture `content-owner-stated`) produces an UNCLEAR item
for the whole second sentence, filed under **Contact / Hosting**, because the
word "Contact" is being used there as a page name, not as an instruction
about a point of contact. See `KNOWN_LIMITS.md` for detail and a suggested
fix (not yet implemented).

### Bugs found and fixed during this review (not just reported)

Four real labelling bugs were found by this same manual-review process over
the course of the build and were fixed, with regression tests added, before
this report's numbers were taken:

1. `"a modern website"` was getting the vague word "modern" wrongly attributed
   to the **Scope** category (via an unrelated "website" keyword match
   elsewhere in the sentence) instead of being a general, uncategorized style
   decision. Fixed by giving each vague word its own fixed category mapping
   instead of inferring one from the rest of the sentence.
2. Only the *first* vague word in a sentence was marking its category as
   "touched" - a second vague word's category (e.g. "quickly" -> deadline)
   was silently ignored, which could wrongly leave that category listed as
   MISSING. Fixed by emitting one item per vague word, not one per sentence.
3. `findCategory` used plain substring matching, so "homepage" falsely
   matched the "page" keyword, and a generic "site"/"website" match could
   steal attribution from a more specific keyword in the same sentence (e.g.
   "The site must include a contact form" was being confirmed under **Scope**
   instead of **Features**). Fixed with word-boundary matching and a
   non-scope-preferred tie-break.
4. `"I will provide all the photos and text myself"` and `"Contact Priya for
   the logo files"` were both left UNCLEAR under Content Owner, even though
   both are concrete, parseable answers. Fixed by adding a first-person
   "I will provide/supply/..." detector and fixing a case-sensitivity bug in
   the named-person detector (it required lowercase "contact", so a sentence
   opening with capitalized "Contact Priya..." never matched).

Full before/after output for every fixture is not reproduced here to keep this
report short; it was generated with Node one-liners against `src/sorter.js`
and cross-checked line by line against the fixture text during the build.

## Server integration smoke test (manual, via curl)

With the server running locally (`ENABLE_AI=false PORT=4321 node
server/server.js`):

- `GET /api/health` -> `{"ok":true,"enableAi":false}` ✓
- `GET /` -> serves `public/index.html` ✓
- `POST /api/ai-parse` with AI disabled -> returns rule-based items and a
  `message` saying AI is disabled ✓ (matches `tests/server.test.js`)
- `POST /api/links` -> returns a 32-hex-char token and owner key, and a
  ready-to-use `/clarify.html?token=...` URL ✓
- `GET /clarify.html` -> serves the client-facing answer page ✓
- `node --check` passed on every `.js` file in `public/`, `src/`, and
  `server/` (syntax validity only - this is not a substitute for the
  `node:test` suite above, just an extra sanity check on the browser-only
  files that `node --test` does not otherwise import).

## Deployed-instance smoke test (manual, via curl against production)

After deploying to Vercel (https://clearbrief-eight.vercel.app), the
serverless function initially crashed on every request with `EROFS:
read-only file system, mkdir '/var/task/data'` (confirmed via `vercel
logs`) - `loadLinks()` ran at module top level and tried to create a `data/`
directory on a read-only filesystem. Fixed by (a) wrapping `loadLinks`/
`saveLinks` in try/catch so link storage degrades to in-memory instead of
crashing the whole server, and (b) setting `DATA_DIR=/tmp/clearbrief-data`
as a Vercel project environment variable. Re-tested after the fix, all via
curl against the live production URL:

- `GET /api/health` -> `200 {"ok":true,"enableAi":false}` ✓
- `GET /` -> `200`, serves the real `index.html` ✓
- `GET /src/sorter.js`, `GET /styles.css`, `GET /templates/shop.json` -> all
  `200` with correct content (confirms `includeFiles` bundled `src/`,
  `public/`, and `templates/` correctly) ✓
- `GET /does-not-exist.xyz` -> `404` ✓
- `POST /api/ai-parse` (AI disabled, as configured) -> `200`, rule-based
  items returned, `message` says AI is disabled ✓
- `POST /api/links` -> `201`, a real token/owner key/URL returned ✓
- `GET /api/links/:token` -> `200`, the questions just created read back
  correctly ✓

This confirms the deployed instance works for every feature as tested, but
see the Client Answer Links entry in `KNOWN_LIMITS.md` for why link
persistence specifically is best-effort (not a guaranteed 14 days) on this
particular deployment target.

## Not tested / explicitly not measured

- **No real browser/DOM testing was performed.** The browser-automation tool
  available in this environment reported "Browser extension is not connected"
  when invoked, so the front end (`public/index.html`, `app.js`,
  `clarify.html`, `clarify.js`) was reviewed by hand and exercised only via
  `curl`/`fetch`-level HTTP checks and `node --check` syntax validation, not
  by actually clicking through it in a browser. Keyboard navigation, screen
  reader behaviour, and visual layout have **not** been verified with real
  assistive technology or a real viewport - do not treat the accessibility
  section of this build as user-tested.
- **AI parsing was not tested end-to-end with a real, working API key.**
  `ENABLE_AI=true` with a deliberately invalid key was tested against the
  live server to confirm the fallback-to-rules path fires correctly on a
  real (failed) network call (see `tests/server.test.js`); the success path
  (a real key returning real, well-formed suggestions) is only tested with a
  mocked `fetch` in `tests/aiParse.test.js`, not against the live Anthropic
  API with a valid key, since none was available in this environment.
- **No load/performance testing.** Not attempted; this is a hackathon-scale
  single-process build (see `KNOWN_LIMITS.md`).
- **No cross-browser testing.** Not attempted at all.

Nothing in this report claims a number that was not produced by an actual
command run during this build.
