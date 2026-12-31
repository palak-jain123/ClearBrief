import { CATEGORIES } from "./checklist.js";

const VALID_STATUSES = new Set(["CONFIRMED", "UNCLEAR", "MISSING"]);
const VALID_CATEGORY_KEYS = new Set([...CATEGORIES.map((c) => c.key), "context"]);

/**
 * Parses the model's raw text output into an array of candidate items.
 * Accepts either a bare JSON array/object or JSON fenced in a ```json
 * code block, since models commonly wrap output that way. Throws if no
 * valid JSON can be found - callers should catch and fall back to rules.
 */
export function parseAiResponseText(raw) {
  if (typeof raw !== "string") throw new Error("AI response was not text");
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const parsed = JSON.parse(candidate.trim());
  const items = Array.isArray(parsed) ? parsed : parsed.items;
  if (!Array.isArray(items)) throw new Error("AI response did not contain an items array");
  return items;
}

/**
 * The non-negotiable safety net: drops any AI-suggested item whose quote
 * is not an exact substring of the original pasted text, and any item
 * that doesn't match the expected shape. Never trusts the model's own
 * claim about where a quote came from.
 */
export function validateAiItems(items, sourceText) {
  if (!Array.isArray(items)) return [];
  const clean = [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const status = typeof raw.status === "string" ? raw.status.toUpperCase() : "";
    if (!VALID_STATUSES.has(status)) continue;

    const categoryKey = typeof raw.categoryKey === "string" && VALID_CATEGORY_KEYS.has(raw.categoryKey)
      ? raw.categoryKey
      : null;

    const quote = typeof raw.quote === "string" ? raw.quote : "";
    if (status !== "MISSING") {
      if (quote.length === 0) continue;
      if (!sourceText.includes(quote)) continue;
    }

    clean.push({
      status,
      categoryKey,
      quote: status === "MISSING" ? "" : quote,
      note: typeof raw.note === "string" ? raw.note : null,
      suggested: true,
    });
  }
  return clean;
}

/**
 * Calls the configured AI provider (Anthropic Messages API) with a prompt
 * asking it to label the request the same way the rule-based sorter does.
 * Isolated behind this function so tests can stub `fetchImpl` instead of
 * hitting the network.
 */
export async function callAiModel(text, { apiKey, model = "claude-haiku-4-5-20251001", fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error("AI_API_KEY is not configured");

  const prompt = `You are labelling a client's project request. Split it into points and label each ` +
    `CONFIRMED, UNCLEAR or MISSING. CONFIRMED means a concrete fact (a number, a named colour, a date, ` +
    `a named person, or an explicit must/should/include). UNCLEAR means a vague word or an ambiguous ` +
    `instruction with no concrete value. For every CONFIRMED or UNCLEAR item, "quote" MUST be an exact, ` +
    `verbatim substring copied from the request text below - never paraphrase it. Respond with ONLY a ` +
    `JSON array of objects: {"status": "CONFIRMED"|"UNCLEAR"|"MISSING", "categoryKey": one of ` +
    `${CATEGORIES.map((c) => c.key).join(", ")} or "context", "quote": string, "note": string}.\n\n` +
    `Request text:\n"""${text}"""`;

  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`AI provider responded with ${res.status}`);
  const body = await res.json();
  const text_ = body?.content?.[0]?.text;
  if (typeof text_ !== "string") throw new Error("AI provider response had no text content");
  return parseAiResponseText(text_);
}
