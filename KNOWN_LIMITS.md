# Known Limits

ClearBrief's core sorter is a rule-based, regex-driven engine, not a language
model. It is deliberately conservative (it never invents a quote, and a
MISSING item never pretends to know an answer), but being rule-based means it
has real, observable blind spots. This document lists the ones found during
manual review of the 14 fixtures in `tests/fixtures/requests.json` (see
`TEST_REPORT.md` for the full walkthrough), plus other limitations that follow
directly from the design.

## Labelling accuracy

- **A page name that matches a category keyword can be mis-flagged.**
  `"We need 3 pages: Home, About, Contact."` tags the whole sentence as an
  open **Contact / Hosting** question, because "Contact" is being used here
  as a page title, not as an instruction to supply contact or hosting
  details. The checklist keyword matcher cannot distinguish the two uses of
  the word. Workaround: edit or delete the mislabelled item in the brief
  before exporting - the raw quote and the fact that it is just UNCLEAR
  (never silently CONFIRMED) makes this easy to catch.
- **Only one named colour is confirmed per sentence.** `"Use a navy and gold
  colour scheme."` confirms "navy" but does not separately itemize "gold",
  since both would otherwise be filed as separate items under the same
  informal "Additional Context" bucket. This is an intentional
  simplification, not a crash - no information is lost from the pasted text
  itself, it is just not split into two items.
- **Definition of Done can essentially never be auto-CONFIRMED.** The spec's
  list of "concrete fact" types (a number, a named colour, a date, a named
  person, an explicit must/should/include) does not include "sign-off
  criteria" as a fact type, so a sentence like "The project is done when the
  client signs off on the final design" is correctly recognised as
  addressing that category, but is always labelled UNCLEAR rather than
  CONFIRMED - by design, since judging whether sign-off criteria are
  "concrete enough" is inherently more subjective than a page count or a
  date.
- **Single-category-per-sentence for the "ambiguous mention" check.** When a
  sentence's facts and vague words don't already cover every category it
  touches, only the first (preferring non-scope) checklist category match is
  turned into an open item for that sentence. A sentence that genuinely
  straddles two uncovered categories by keyword alone (not by vague word -
  those are each handled individually) will only surface one of them. In
  practice this is rare, since most such sentences are short enough to only
  plausibly concern one category.
- **English only, informal register.** Keyword and date/colour/month lists
  are English-only and US/India-centric in places (e.g. "rupees", "GoDaddy").
  Non-English input, or very different phrasing conventions, will under-detect
  concrete facts and vague words alike.

## By design, not a bug

- **Never guesses.** If a detail genuinely is not stated, it stays MISSING or
  UNCLEAR with "To be confirmed" in the brief - there is no fallback that
  invents a plausible-sounding answer, even when one would be easy to guess
  (e.g. assuming a typical small-business site has 5 pages).
- **Templates only ever add MISSING items.** A starter template (shop,
  portfolio, booking) adds checklist categories, but never marks anything
  confirmed on its own - it will only ever increase the number of open
  questions, never pre-fill an answer.
- **AI suggestions require acceptance.** Even with AI parsing enabled, every
  AI-suggested item is marked "Suggested" and excluded from the brief/
  questions until a person accepts it, and any suggested quote that is not a
  verbatim substring of the pasted text is dropped server-side before it ever
  reaches the browser.

## AI parsing (Round 3 feature)

- Only tested against Anthropic's Messages API with a mocked HTTP layer (see
  `tests/aiParse.test.js`) and against the real endpoint with an intentionally
  invalid key, to exercise the "AI call fails -> fall back to rules" path (see
  `tests/server.test.js`). It has not been exercised end-to-end with a real,
  working `AI_API_KEY`, since none was available in this environment - see
  `TEST_REPORT.md`.
- The model is asked to return JSON and to copy quotes verbatim, but nothing
  stops a model from paraphrasing anyway; the substring check is the actual
  safety net, not the prompt wording. A model that paraphrases every quote
  will have all of its items silently dropped, and the UI will show an empty
  "Suggested" list for that attempt rather than an error - this is correct
  behaviour (never show a fabricated quote) but can look like "AI returned
  nothing" from a result’s point of view.

## Client answer links (Round 3 feature)

- **On the deployed Vercel instance specifically, link storage is
  best-effort, not a reliable 14 days.** Vercel's serverless filesystem is
  read-only outside `/tmp`, and `/tmp` does not persist across cold starts or
  separate instances. `DATA_DIR` is set to `/tmp/clearbrief-data` there so
  writes succeed instead of crashing the request, but a link created on one
  instance can simply not exist on the next cold start or redeploy - in
  local smoke testing against the live deployment, create -> read-back ->
  GET worked within the same short session, but nothing here guarantees it
  survives to day 14. Run the app with `npm start` on a host with a real
  persistent process (see README.md's "Deploying" section) if you need the
  full 14-day guarantee this feature was built for.
- Storage is a single `data/links.json` file read and rewritten on every
  write. This is fine for a persistent-process deployment but is not safe
  under concurrent writes at real scale (no file locking) and does not scale
  past a single server process/instance.
- There is no rate limiting on link creation, answer submission, or owner-key
  guesses beyond the 128-bit key space itself.
- The owner key is passed as a URL query parameter (`?ownerKey=...`) for
  simplicity. Query parameters can end up in browser history and in server
  access logs if the owner's own infrastructure logs full URLs - treat the
  owner link like a password reset link, not like a public bookmark.

## Front end

- No automated browser/DOM tests were run (no in-environment browser
  available during this build - see `TEST_REPORT.md`). The server's HTML/CSS/
  JS was reviewed by hand and exercised via `curl`/`fetch`-based integration
  tests, plus a syntax check (`node --check`) on every JS file, but real
  keyboard-navigation and screen-reader behaviour have not been verified with
  actual assistive technology.
