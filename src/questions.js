import { CATEGORIES } from "./checklist.js";

const BASE_RANK = new Map(CATEGORIES.map((c) => [c.key, c.rank]));

/**
 * Builds a ranked list of plain-language client questions, one decision per
 * question, from every UNCLEAR or MISSING item. Ranked by blocking impact:
 * scope and deadline first, then content/features, then nice-to-haves
 * (definition of done, contact/hosting, budget), then any template-added
 * categories.
 */
export function rankQuestions(sortResult, { extraCategories = [] } = {}) {
  const rankByKey = new Map(BASE_RANK);
  extraCategories.forEach((c, i) => {
    if (!rankByKey.has(c.key)) rankByKey.set(c.key, 8 + i);
  });

  const labelByKey = new Map([...CATEGORIES, ...extraCategories].map((c) => [c.key, c.label]));

  const candidates = sortResult.items.filter((i) => i.status === "UNCLEAR" || i.status === "MISSING");

  const questions = candidates.map((item, index) => ({
    rank: rankByKey.get(item.categoryKey) ?? 99,
    order: index,
    categoryKey: item.categoryKey,
    categoryLabel: labelByKey.get(item.categoryKey) || item.categoryKey,
    question: item.note,
    quote: item.quote,
    status: item.status,
  }));

  questions.sort((a, b) => a.rank - b.rank || a.order - b.order);

  return questions.map(({ order, ...rest }) => rest);
}
