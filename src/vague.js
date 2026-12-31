// Vague-word map: every entry is a phrase that sounds like a decision but
// actually hides one. The `question` is the concrete decision the word
// leaves open - it is what the client will be asked instead of guessed.
// `category` names which required checklist category (if any) this word's
// open decision belongs to; words about pure look-and-feel carry no
// category (null) rather than being guessed from whatever else is in the
// same sentence, so e.g. "modern" in "a modern website" never gets
// mislabelled as a scope (page-count) question.
//
// Longer phrases are listed before the shorter words they contain
// (e.g. "easy to use" before "easy") so the matcher prefers the fuller
// phrase and never double-reports the same text.

export const VAGUE_WORDS = [
  { word: "asap", category: "deadline", question: "What exact date or time does this need to be done by?" },
  { word: "as soon as possible", category: "deadline", question: "What exact date or time does this need to be done by?" },
  { word: "user-friendly", category: "features", question: "What specific behaviour makes it \"user-friendly\" - fewer steps, bigger text, plain language?" },
  { word: "easy to use", category: "features", question: "What specific behaviour makes it \"easy to use\" - fewer steps, bigger text, plain language?" },
  { word: "mobile-friendly", category: "features", question: "Which devices and screen sizes must be supported, and is there a design to match?" },
  { word: "nice-looking", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "high-quality", category: "features", question: "What does \"high quality\" mean here - a measurable standard, or an example to match?" },
  { word: "state of the art", category: "features", question: "What specific capability or technology is meant by \"state of the art\"?" },
  { word: "modern", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "sleek", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "clean", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "minimalist", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "professional", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "attractive", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "elegant", category: null, question: "What look is wanted - a colour palette, a style, or an example site to match?" },
  { word: "catchy", category: null, question: "What specific name, tagline, or example is wanted?" },
  { word: "nice", category: null, question: "What specifically should it look or feel like?" },
  { word: "good", category: null, question: "What specifically counts as \"good\" here - is there a measurable standard or example?" },
  { word: "great", category: null, question: "What specifically counts as \"great\" here - is there a measurable standard or example?" },
  { word: "best", category: null, question: "What specifically makes an option \"the best\" - cost, speed, features?" },
  { word: "simple", category: null, question: "What should be left out or simplified, specifically?" },
  { word: "quickly", category: "deadline", question: "What exact date or time does this need to be done by?" },
  { word: "quick", category: "deadline", question: "What exact date or time does this need to be done by?" },
  { word: "fast", category: "deadline", question: "What exact date, time, or load-speed target is meant by \"fast\"?" },
  { word: "soon", category: "deadline", question: "What exact date or time does this need to be done by?" },
  { word: "some", category: null, question: "How many, specifically, and which ones?" },
  { word: "several", category: null, question: "How many, specifically?" },
  { word: "a few", category: null, question: "How many, specifically?" },
  { word: "various", category: null, question: "Which specific items or categories are meant?" },
  { word: "affordable", category: "budget", question: "What is the actual budget or price ceiling?" },
  { word: "cheap", category: "budget", question: "What is the actual budget or price ceiling?" },
  { word: "reasonable", category: "budget", question: "What is the actual budget, timeline, or standard considered \"reasonable\"?" },
  { word: "robust", category: "features", question: "What specific reliability requirement is meant - uptime target, error handling, load volume?" },
  { word: "scalable", category: "features", question: "What specific future volume or growth does this need to support?" },
  { word: "intuitive", category: "features", question: "What specific interaction should feel obvious, and to whom?" },
  { word: "engaging", category: "features", question: "What specific action should the visitor take, and how will engagement be measured?" },
  { word: "responsive design", category: "features", question: "Which specific screen sizes or devices must be supported?" },
  { word: "seo-friendly", category: "features", question: "Which specific keywords or search goals should the site target?" },
];

const PHRASE_PATTERNS = VAGUE_WORDS.map((entry) => ({
  ...entry,
  regex: new RegExp(`\\b${escapeRegExp(entry.word)}\\b`, "gi"),
}));

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Finds every vague-word occurrence in `text`, longest phrase first so that
 * e.g. "easy to use" is reported instead of also reporting a contained word.
 * Returns matches with the exact substring as it appears in `text` (so the
 * quote is always verifiable), sorted by position.
 */
export function findVagueMatches(text) {
  if (typeof text !== "string" || text.length === 0) return [];

  const claimed = new Array(text.length).fill(false);
  const matches = [];

  for (const { word, category, question, regex } of PHRASE_PATTERNS) {
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      let overlaps = false;
      for (let i = start; i < end; i++) {
        if (claimed[i]) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        for (let i = start; i < end; i++) claimed[i] = true;
        matches.push({ word, category, question, quote: text.slice(start, end), index: start });
      }
      if (regex.lastIndex === m.index) regex.lastIndex++;
    }
  }

  matches.sort((a, b) => a.index - b.index);
  return matches;
}
