# Roadmap

Ideas for after the hackathon, roughly in order of expected value. None of this
is built yet - see `KNOWN_LIMITS.md` for what exists today and its rough edges.

## Near term

- **Fix the known false positive.** Teach the checklist matcher to recognise
  a colon-delimited page list ("Home, About, Contact") so a page literally
  named "Contact" stops tripping the Contact/Hosting keyword.
- **Itemize every named colour in a sentence**, not just the first one found.
- **Per-item accept/reject in the UI for AI suggestions**, rather than an
  all-or-nothing accept of the AI pass (the server-side substring filter
  already exists; this is purely a front-end affordance).
- **Inline editing of individual items** (not just whole brief sections) so a
  user can promote a single UNCLEAR item to a manually-confirmed one without
  retyping the whole section.

## Medium term

- **Real end-to-end AI testing** against a live `AI_API_KEY`, plus a second
  provider option (so a team isn't locked into one vendor) behind the same
  `ENABLE_AI` flag and the same drop-invalid-quotes safety net.
- **More starter templates** (e.g. restaurant/menu site, event/RSVP page,
  nonprofit/donation site), and a way for a team to define their own template
  JSON without touching code.
- **Answer-driven re-sort**: when a client answers a question through the
  client link, feed that answer text back through the sorter so it can become
  a new CONFIRMED item in the owner's brief automatically (today the owner
  has to copy the answer in by hand).
- **Replace the single `data/links.json` file** with per-link files or a small
  embedded database, so concurrent writes are safe and a corrupt write can't
  take down every link at once.

## Longer term / exploratory

- **Multi-language support** for the vague-word map and checklist keywords.
- **A lightweight scoring/confidence signal** on each label, surfaced in the
  UI, instead of a flat CONFIRMED/UNCLEAR/MISSING split - while still never
  presenting a guess as a fact.
- **Team accounts** if there's real demand for shared drafts across a team -
  deliberately out of scope today, since "no sign-up" was a hard requirement
  for this round.
