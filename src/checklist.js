// Required checklist categories. Every brief must address each one; any
// category with no matching sentence in the request becomes a MISSING item.
//
// `keywords` are used to decide which category a sentence is *about*.
// `missingQuestion` is the plain-language question asked when the category
// never comes up at all - it never invents an answer, only asks for one.

export const CATEGORIES = [
  {
    key: "scope",
    label: "Scope / Pages",
    keywords: ["page", "pages", "site", "website", "section", "sections", "app", "application", "scope"],
    missingQuestion: "How many pages or sections does the project need, and what is each one for?",
    rank: 1,
  },
  {
    key: "deadline",
    label: "Deadline",
    keywords: ["deadline", "due", "launch", "by ", "date", "week", "weeks", "month", "months", "day", "days"],
    missingQuestion: "What is the exact deadline or launch date?",
    rank: 2,
  },
  {
    key: "features",
    label: "Features",
    keywords: ["feature", "features", "form", "login", "signup", "sign-up", "cart", "checkout", "search", "gallery", "booking", "payment", "blog", "chat", "contact form", "newsletter", "video", "map"],
    missingQuestion: "What specific features must the project include (e.g. contact form, search, booking, payments)?",
    rank: 3,
  },
  {
    key: "contentOwner",
    label: "Content Owner",
    keywords: ["content", "copy", "text", "photos", "images", "write", "writing", "provide the", "supply the"],
    missingQuestion: "Who will provide the text and images - the client or the team?",
    rank: 4,
  },
  {
    key: "definitionOfDone",
    label: "Definition of Done",
    keywords: ["done when", "ready when", "complete when", "finished when", "accept", "approval", "sign off", "sign-off", "success looks like", "definition of done"],
    missingQuestion: "What does \"finished\" look like - what must be true for the project to be signed off?",
    rank: 5,
  },
  {
    key: "contactHosting",
    label: "Contact / Hosting",
    keywords: ["host", "hosting", "domain", "server", "email", "phone", "contact", "address", "godaddy", "bluehost", "aws", "netlify", "vercel"],
    missingQuestion: "Where will this be hosted, and who is the point of contact for access/domain details?",
    rank: 6,
  },
  {
    key: "budget",
    label: "Budget",
    keywords: ["budget", "$", "cost", "price", "pricing", "dollars", "rupees", "₹", "pay", "payment of"],
    missingQuestion: "What is the budget for this project?",
    rank: 7,
  },
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(sentenceLower, keyword) {
  // Keywords ending in a space (e.g. "by ") are intentional phrase
  // fragments, not whole words - keep them as plain substring checks.
  // Everything else is matched on a word boundary so e.g. the "page"
  // keyword does not fire on "homepage", and "app" does not fire on
  // "application" twice or on unrelated words like "happy".
  if (/[^a-z0-9]$/.test(keyword) || / /.test(keyword)) {
    return sentenceLower.includes(keyword);
  }
  return new RegExp(`\\b${escapeRegExp(keyword)}\\b`).test(sentenceLower);
}

/**
 * Finds which required category a sentence is about. When more than one
 * category's keywords match, a specific match (e.g. "contact form" ->
 * features) wins over scope's own keywords ("site"/"website"/"page"),
 * since those are generic enough to appear in almost any sentence about a
 * website - scope should only "win" when nothing more specific is present.
 */
export function findCategory(sentenceLower) {
  const matches = [];
  for (const category of CATEGORIES) {
    for (const kw of category.keywords) {
      if (matchesKeyword(sentenceLower, kw)) {
        matches.push(category);
        break;
      }
    }
  }
  if (matches.length === 0) return null;
  const nonScope = matches.find((c) => c.key !== "scope");
  return nonScope || matches[0];
}

export function getCategory(key) {
  return CATEGORIES.find((c) => c.key === key) || null;
}
