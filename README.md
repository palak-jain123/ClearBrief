# ClearBrief

Paste one messy client request. Get back exactly what's confirmed, what's
unclear, and what's missing - each with the exact words it came from - plus a
ranked list of plain-language questions to ask the client, and an editable
brief you can copy, export, or save as a draft.

Built for **Code of Duty Hackathon 2026, Round 3** by **Team Zoro** (Tarun
Jindal and Palak Jain).

**Live:** https://clearbrief-eight.vercel.app

Non-negotiables this build sticks to:

- Never fills a gap with a guess - open items read "To be confirmed".
- Every label's quote is an exact substring of the pasted text (checked by an
  automated test against every fixture request, not just asserted).
- Nothing is stored anywhere unless you click "Save draft".
- No sign-up, no accounts, no analytics.

## Quick start

Requires **Node.js 20+** (tested on Node 24.13.0) and nothing else - the core
logic has zero runtime dependencies.

```bash
npm install     # no-op today; there is nothing to install
npm test        # runs the full test suite (node:test)
npm start       # starts the server at http://localhost:3000
```

Then open `http://localhost:3000` in a browser, paste a request, and click
**Sort request**.

### Environment variables

| Variable      | Default | Purpose                                                            |
| ------------- | ------- | ------------------------------------------------------------------- |
| `PORT`        | `3000`  | Port the server listens on.                                         |
| `ENABLE_AI`   | `false` | Turns on the optional AI-assisted parsing endpoint.                  |
| `AI_API_KEY`  | (none)  | Server-side key for the AI provider. Never sent to the browser.     |
| `AI_MODEL`    | `claude-haiku-4-5-20251001` | Model id used for AI-assisted parsing, if enabled. |

Copy `.env.example`-style usage directly into your shell, or a process
manager's environment config - there is no `.env` file loader built in
(deliberately: one less dependency), so export these before running `npm
start` if you want to change them.

## Project structure

```
public/            Plain HTML/CSS/JS front end - no build step, no framework
  index.html         Main paste -> sort -> brief -> questions flow
  clarify.html/.js    Client-facing page for answering a shared question link
  app.js, styles.css
src/               Zero-runtime-dependency core logic (unit tested directly)
  sorter.js           Splits text into sentences, labels CONFIRMED/UNCLEAR/MISSING
  vague.js            Vague-word -> open-decision-question map
  checklist.js        The 7 required checklist categories
  brief.js            Builds the editable brief from a sort result
  questions.js        Ranks client questions by blocking impact
  export.js           Plain-text and Markdown rendering
  storage.js          localStorage save/load (browser-only, opt-in)
  links.js            Client-answer-link record logic (token/owner-key/expiry)
  aiParse.js           AI-response parsing, quote-substring validation, provider call
server/
  server.js           node:http server: static files + the three Round 3 API routes
templates/          Starter-template checklist additions (shop/portfolio/booking)
tests/              node:test unit + integration tests, plus tests/fixtures/
```

## How it works (architecture)

1. **Splitting & labelling** (`src/sorter.js`): the pasted text is split into
   sentences on `.`, `!`, `?`, and newlines, each kept as an exact substring
   of the original (never re-typed), so every downstream "quote" is
   guaranteed verifiable. Each sentence is checked for:
   - a **concrete fact** (`collectConcreteFacts`): a page/section count, a
     money amount, an explicit date/relative deadline, a named colour, a
     named person introduced via "Contact X"/"ask X"/etc., a first-person
     commitment ("I will provide..."), or an explicit must/should/include
     tied to a specific category - each becomes a CONFIRMED item.
   - a **vague word** (`src/vague.js`): each vague word/phrase found becomes
     its own UNCLEAR item, carrying the decision it leaves open. A vague
     word's category (if any) comes from the word itself (e.g. "ASAP" is
     always about the deadline), never guessed from unrelated keywords
     elsewhere in the same sentence.
   - an **ambiguous category mention** with no concrete value (e.g. "I need a
     website" mentions scope but gives no page count) - its own UNCLEAR item.
   After every sentence is processed, any of the 7 required checklist
   categories never touched by a CONFIRMED or UNCLEAR item becomes a MISSING
   item with an empty quote and its standard question.
2. **Brief building** (`src/brief.js`): one section per checklist category.
   A section only fills in with content if at least one CONFIRMED item
   exists for it; otherwise it reads "To be confirmed".
3. **Question ranking** (`src/questions.js`): every UNCLEAR/MISSING item
   becomes one ranked question (one decision each), ordered by blocking
   impact: scope & deadline first, then content/features, then definition of
   done / contact-hosting / budget, then any template-added categories.
4. **Export** (`src/export.js`): renders the (possibly hand-edited) brief and
   questions as plain text or Markdown for copy/download.
5. **Server** (`server/server.js`): a single `node:http` server with no
   framework. Serves `public/`, and also serves `src/` and `templates/`
   statically so the exact same ES modules run in the browser and in
   `node:test` - there is no separate browser build. Implements the three
   Round 3 API routes (below).

## The three Round 3 improvements

### 1. Optional, user-reviewed AI parsing

`POST /api/ai-parse` with `{ "text": "..." }`.

- Off by default (`ENABLE_AI=false`). When off, or when `AI_API_KEY` is
  unset, or when the AI call fails for any reason, the response falls back
  to the exact same rule-based sorter (`source: "rules"`) and says so in
  `message`.
- When on, the server prompts the configured model (Anthropic's Messages
  API by default) to label the text the same way the rule-based sorter
  does, parses its JSON response (`src/aiParse.js`'s `parseAiResponseText`,
  which also tolerates a fenced ` ```json ` block), and then - critically -
  **drops any item whose `quote` is not an exact substring of the original
  text** (`validateAiItems`). Every surviving item is marked `suggested:
  true`; the front end is expected to show these as "Suggested" and only
  fold an item into the real brief once a person accepts it.

### 2. Client answer links (opt-in)

- `POST /api/links` with `{ "questions": [...] }` creates a random 128-bit
  hex token (the link's own secret) and a *separate* random 128-bit owner
  key, returns both plus a ready-to-share URL. Only the owner key's SHA-256
  hash is ever stored - the key itself is shown exactly once, in that
  response, and cannot be recovered afterwards.
- `GET /api/links/:token` returns the open questions (no secrets) for the
  client to answer. `POST /api/links/:token/answers` saves whatever the
  client typed.
- `GET /api/links/:token?ownerKey=...` returns the questions and answers for
  the owner, after verifying the owner key with a constant-time comparison.
- `DELETE /api/links/:token?ownerKey=...` permanently deletes the link, its
  questions, and its answers.
- Links expire **14 days** after creation. A purge runs once at server
  startup and once every hour, permanently deleting expired links from
  `data/links.json` (which is gitignored - nothing here is ever committed).

### 3. Starter templates

`templates/shop.json`, `templates/portfolio.json`, `templates/booking.json`
each list extra checklist categories a project of that type usually needs
(e.g. shop adds Payments & Checkout, Shipping & Returns; booking adds a
Cancellation Policy). Selecting one in the UI passes `extraCategories` into
`sortRequest`/`buildBrief`/`rankQuestions`. Templates **only ever add
categories to the MISSING check** - they are never used to detect a concrete
fact in the pasted text, so a template can only ever raise new open
questions, never mark anything confirmed on its own.

## Tech stack

- **Runtime:** Node.js 20+ (built and tested on Node v24.13.0, npm 11.6.2).
- **Core logic (`src/`):** zero runtime dependencies - plain ES modules.
- **Server:** `node:http` + `node:fs`, `node:crypto` (for the 128-bit tokens
  and SHA-256 owner-key hashing), `node:url`. No Express, no framework.
- **Front end (`public/`):** plain HTML/CSS/JS, ES modules loaded directly by
  the browser (`<script type="module">`) with no bundler/build step - the
  browser runs literally the same `src/*.js` files the tests import.
- **AI provider (optional, off by default):** Anthropic's Messages API
  (`https://api.anthropic.com/v1/messages`), called via the global `fetch`.
  No SDK dependency - just a JSON POST with a server-side `x-api-key`.
- **Tests:** `node:test` (built into Node, zero dependencies) - unit tests
  for every `src/` module, plus `tests/server.test.js`, which spawns the
  real server as a child process per test and drives it with `fetch`.

## Running the tests

```bash
npm test
```

This runs every file under `tests/` via `node --test`. See `TEST_REPORT.md`
for the actual output summary and a manual accuracy review of the 14
fixtures in `tests/fixtures/requests.json`.

## Deploying

There is no build step - the same `requestHandler` in `server/server.js`
runs everywhere; only the entry point differs.

### Deployed here: Vercel (serverless)

**Live at https://clearbrief-eight.vercel.app.**

`api/index.js` re-exports `requestHandler` as a Vercel serverless function
entry point, and `vercel.json` rewrites every path to it (so the exact same
routing/static-file logic the local server uses handles the deployed site
too - `src/`, `public/`, and `templates/` are included in the function bundle
via `includeFiles`). Deployed with:

```bash
vercel deploy --prod
```

**Trade-off of this target:** Vercel's serverless filesystem is read-only
except for `/tmp`, which does not persist across cold starts or separate
instances. `DATA_DIR` is set to `/tmp/clearbrief-data` as a project
environment variable so client-answer-link writes succeed instead of
crashing, but that storage is **best-effort only** on this deployment - a
link can disappear on a cold start or a redeploy instead of surviving the
full 14 days. Sorting, the brief, questions, export, and AI-parsing are
unaffected by this (they're stateless per request). See `KNOWN_LIMITS.md`.

`ENABLE_AI` is left at its default (`false`) on this deployment - no
`AI_API_KEY` was set, so AI parsing responds with the rule-based fallback
there, exactly as it does locally with AI disabled.

### Alternative: a persistent Node process (full feature parity)

For a deployment where client-answer-links reliably persist for their full
14-day lifetime, run `npm start` under a long-lived process instead:

- **Render / Railway / Fly.io:** set the start command to `npm start`, set
  `PORT` from the platform's provided environment variable (the server
  already reads `process.env.PORT`), and set `ENABLE_AI`/`AI_API_KEY` as
  secret environment variables if you want AI parsing on. Give it persistent
  disk for the `data/` directory (or set `DATA_DIR` to wherever that disk is
  mounted).
- **A plain VPS:** `git clone`, `npm start` under a process manager
  (systemd, pm2), reverse-proxied behind nginx/Caddy for TLS.
