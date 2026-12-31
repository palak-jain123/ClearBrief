# Privacy

ClearBrief is built so that the easy path is also the private path. This document
states exactly what is stored, where, and for how long.

## No sign-up, no accounts

There is no account system, no login, and no tracking of who you are. Nothing is
tied to an identity.

## Nothing is stored unless you ask for it

- Pasting a request and clicking **Sort request** runs entirely in your browser.
  The text never leaves your machine unless you separately turn on AI parsing or
  create a client answer link (both described below).
- Clicking **Save draft** is the only action that writes anything to disk/browser
  storage on your own initiative. It saves the pasted text, your edited brief, and
  the generated questions to **your browser's `localStorage`** - not to any server.
  It stays on your device, is never transmitted anywhere, and is removed if you
  clear your browser's site data for ClearBrief.
- Closing the tab or reloading the page without clicking "Save draft" discards
  everything. There is no autosave.

## Optional AI-assisted parsing

If you tick "Try AI-assisted parsing" and click **Sort request**, the pasted text
is sent from your browser to ClearBrief's server, which forwards it to the
configured AI provider (Anthropic's API) using a server-side API key, to get
labelling suggestions. This only happens when you explicitly opt in for that one
request - it is off by default (`ENABLE_AI=false`), and if it is off or fails for
any reason, the request is processed locally by the rule-based sorter instead and
the UI says so. AI suggestions are never auto-accepted: every suggested item is
marked "Suggested" and only becomes part of your brief if you accept it. The
server does not log or retain the text it forwards to the AI provider; what the
AI provider itself retains is governed by its own policies, not ClearBrief's.

## Optional client answer links

If you click **Create client answer link**, the server stores the following in
`data/links.json` on the server (not committed to source control, not readable
by anyone without the link or the owner key):

- The list of open questions you chose to share (exactly the question text and
  category, nothing else from your draft).
- Whatever the client types into the answer fields, once they click "Save
  answers". Nothing is collected before they submit.
- A timestamp of when the link was created and when it expires.
- A one-way SHA-256 hash of the owner key (the key itself is shown to you once,
  at creation, and is never stored or retrievable afterwards - only its hash is
  kept, purely to verify a key presented later).

No other personal data is collected - no names, no emails, no IP addresses, no
analytics, no cookies.

**Expiry:** every link expires automatically **14 days** after creation. A purge
runs once at server startup and once every hour afterwards, permanently deleting
any expired link's questions and answers from `data/links.json`.

**Manual deletion:** the link's owner can delete it (and everything stored under
it) at any time by presenting the owner key, via the "Delete this link" button on
the owner view or `DELETE /api/links/:token`.

## No analytics, no third-party scripts

The front end loads no external scripts, fonts, or trackers of any kind. Every
asset is served by ClearBrief's own server from its own `public/`, `src/`, and
`templates/` directories.
