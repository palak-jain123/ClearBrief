import { findVagueMatches } from "./vague.js";
import { CATEGORIES, findCategory } from "./checklist.js";

const COLOR_WORDS = [
  "red", "blue", "green", "yellow", "black", "white", "navy", "teal",
  "purple", "orange", "pink", "gray", "grey", "maroon", "gold", "silver",
  "turquoise", "beige", "brown", "burgundy", "charcoal", "crimson",
];

const MONTHS = [
  "january", "february", "march", "april", "may", "june", "july",
  "august", "september", "october", "november", "december",
];

const WEEKDAYS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

const MUST_SHOULD_RE = /\b(must|should|need to|needs to|has to|have to|require[sd]?|include[sd]?|including)\b/i;

const SELF_PROVIDE_RE = /\b(?:I|we)(?:'ll|\s+will|\s+can|\s+shall)\s+(?:provide|supply|send|write|prepare|handle|create|deliver)\b/i;

/**
 * Looks for every concrete, checkable fact in a sentence: a page count, a
 * date/deadline, a money amount, a named colour, a named person introduced
 * via contact/ask/email, or an explicit must/should/include instruction
 * paired with a known category. A single sentence can confirm more than one
 * category (e.g. a page count AND a launch date). Returns the exact matched
 * substrings (never an invented one), one per distinct category found -
 * first match per category wins, never duplicated.
 */
export function collectConcreteFacts(sentence) {
  const lower = sentence.toLowerCase();
  const found = new Map(); // categoryKey -> {quote, categoryKey}

  const add = (categoryKey, quote) => {
    if (!found.has(categoryKey)) found.set(categoryKey, { quote, categoryKey });
  };

  // Page / section counts -> scope
  let m = sentence.match(/\b\d+\s*[- ]?\s*(?:pages?|sections?|screens?)\b/i);
  if (m) add("scope", m[0]);

  // Money amounts -> budget
  m = sentence.match(/(?:\$|₹|Rs\.?\s?|INR\s?|USD\s?)\s?\d[\d,]*(?:\.\d+)?/i);
  if (m) add("budget", m[0]);
  m = sentence.match(/\b\d[\d,]*(?:\.\d+)?\s?(?:dollars|rupees|usd|inr)\b/i);
  if (m) add("budget", m[0]);

  // Explicit dates -> deadline
  for (const month of MONTHS) {
    const re = new RegExp(`\\b(${month}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)?\\s+${month})\\b`, "i");
    m = sentence.match(re);
    if (m) add("deadline", m[0]);
  }
  m = sentence.match(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/);
  if (m) add("deadline", m[0]);
  m = sentence.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (m) add("deadline", m[0]);
  for (const day of WEEKDAYS) {
    const re = new RegExp(`\\bby\\s+${day}\\b`, "i");
    m = sentence.match(re);
    if (m) add("deadline", m[0]);
  }
  m = sentence.match(/\b(?:within|in)\s+\d+\s+(?:days?|weeks?|months?)\b/i);
  if (m) add("deadline", m[0]);

  // Named colour -> design detail (kept as context, not a required category)
  for (const color of COLOR_WORDS) {
    const re = new RegExp(`\\b${color}\\b`, "i");
    m = sentence.match(re);
    if (m) add("context", m[0]);
  }

  // Named person introduced for content/contact -> contentOwner or contactHosting.
  // The keyword half is matched case-insensitively (sentences often open with
  // "Contact ...") while the name itself must still start with a capital
  // letter, so this never fires on a lowercase common noun.
  m = sentence.match(/\b(?:[Cc]ontact|[Aa]sk|[Ee]mail|[Rr]each out to|[Tt]alk to)\s+([A-Z][a-zA-Z]+)\b/);
  if (m) {
    const key = /\b(host|hosting|domain|server)\b/i.test(sentence) ? "contactHosting" : "contentOwner";
    add(key, m[0]);
  }

  // A first-person commitment to provide content -> contentOwner
  m = sentence.match(SELF_PROVIDE_RE);
  if (m) add("contentOwner", m[0]);

  // Explicit must/should/include paired with a recognised category. Scope
  // is deliberately excluded here: "site"/"website" are generic enough to
  // appear in almost any sentence, so the only way scope gets CONFIRMED is
  // an actual page/section count (above) - never an incidental "must".
  if (MUST_SHOULD_RE.test(sentence)) {
    const category = findCategory(lower);
    if (category && category.key !== "scope" && !found.has(category.key)) {
      const mm = sentence.match(MUST_SHOULD_RE);
      add(category.key, mm[0]);
    }
  }

  return [...found.values()];
}

/**
 * Convenience wrapper returning only the first concrete fact found (or
 * null), for callers that just need a yes/no concreteness check.
 */
export function detectConcreteFact(sentence) {
  const facts = collectConcreteFacts(sentence);
  return facts.length > 0 ? facts[0] : null;
}

/**
 * Splits raw pasted text into sentences on . ! ? and newlines, returning
 * each sentence as the EXACT substring of `text` it came from (after
 * trimming surrounding whitespace) so every downstream quote is verifiable.
 */
export function splitSentences(text) {
  const sentences = [];
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i];
    const isBoundary = i === text.length || ch === "." || ch === "!" || ch === "?" || ch === "\n";
    if (isBoundary) {
      const chunk = text.slice(start, i);
      const trimmed = chunk.trim();
      if (trimmed.length > 0) {
        const offset = chunk.indexOf(trimmed);
        sentences.push({ text: trimmed, start: start + offset });
      }
      start = i + 1;
    }
  }
  return sentences;
}

let nextId = 1;
function makeId() {
  return `item-${nextId++}`;
}

/**
 * Splits the pasted request into points and labels each CONFIRMED, UNCLEAR
 * or MISSING, with every label carrying the exact source quote it came
 * from. Never invents a quote: CONFIRMED/UNCLEAR quotes are substrings
 * returned by splitSentences/detectConcreteFact/findVagueMatches; MISSING
 * items (no matching sentence at all) carry an empty quote.
 *
 * `extraCategories` lets a starter template add checklist categories (it
 * must never mark anything confirmed - templates only ever produce MISSING
 * items if the request didn't already address them).
 */
export function sortRequest(text, { extraCategories = [] } = {}) {
  if (typeof text !== "string") throw new TypeError("sortRequest expects a string");

  const sentences = splitSentences(text);
  const items = [];
  const touched = new Set();

  for (const { text: sentence } of sentences) {
    const vagueMatches = findVagueMatches(sentence);
    const facts = collectConcreteFacts(sentence);
    const category = findCategory(sentence.toLowerCase());

    // Every concrete fact in the sentence becomes its own CONFIRMED item,
    // even when the same sentence also carries a vague word elsewhere.
    for (const fact of facts) {
      if (fact.categoryKey !== "context") touched.add(fact.categoryKey);
      items.push({
        id: makeId(),
        status: "CONFIRMED",
        categoryKey: fact.categoryKey,
        quote: fact.quote,
        sentence,
        note: null,
        vagueWords: [],
      });
    }

    // A vague word's category comes from the word itself (e.g. "ASAP" is
    // always about the deadline), never guessed from some other keyword
    // that happens to share the sentence - that's what caused "a modern
    // website" to get wrongly filed as a scope/page-count question. Each
    // vague word is its own point: a sentence with two vague words (e.g.
    // "modern" and "quickly") must raise two separate decisions, and must
    // mark both of their categories touched, not just the first one found.
    for (const match of vagueMatches) {
      const categoryKey = match.category || null;
      if (categoryKey) touched.add(categoryKey);
      items.push({
        id: makeId(),
        status: "UNCLEAR",
        categoryKey,
        quote: match.quote,
        sentence,
        note: match.question,
        vagueWords: [{ word: match.word, category: match.category, quote: match.quote, question: match.question }],
      });
    }

    // Independently of any vague word, a sentence can mention a required
    // category by keyword without giving it a concrete value (e.g. "I need
    // a website" mentions scope but gives no page count). That is its own
    // ambiguous-instruction item, unless a concrete fact already confirmed
    // this exact category, or a vague word already raised the same category
    // (no need to ask about it twice in near-identical words).
    const vagueCategoryKeys = new Set(vagueMatches.map((v) => v.category).filter(Boolean));
    if (category && !facts.some((f) => f.categoryKey === category.key) && !vagueCategoryKeys.has(category.key)) {
      touched.add(category.key);
      items.push({
        id: makeId(),
        status: "UNCLEAR",
        categoryKey: category.key,
        quote: sentence,
        sentence,
        note: `This mentions ${category.label.toLowerCase()} but gives no concrete detail. ${category.missingQuestion}`,
        vagueWords: [],
      });
    }

    if (facts.length === 0 && vagueMatches.length === 0 && !category) {
      items.push({
        id: makeId(),
        status: "CONFIRMED",
        categoryKey: "context",
        quote: sentence,
        sentence,
        note: null,
        vagueWords: [],
      });
    }
  }

  const allCategories = [...CATEGORIES, ...extraCategories];
  for (const category of allCategories) {
    if (!touched.has(category.key)) {
      items.push({
        id: makeId(),
        status: "MISSING",
        categoryKey: category.key,
        quote: "",
        sentence: null,
        note: category.missingQuestion,
        vagueWords: [],
      });
    }
  }

  const vagueFlags = findVagueMatches(text);

  return { raw: text, items, vagueFlags };
}
