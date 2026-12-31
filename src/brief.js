import { CATEGORIES } from "./checklist.js";

/**
 * Builds an editable brief from a sortRequest() result. Only CONFIRMED
 * items ever fill in a section's content - anything else leaves the
 * section reading "To be confirmed". Never guesses.
 */
export function buildBrief(sortResult, { extraCategories = [] } = {}) {
  const { items } = sortResult;
  const allCategories = [...CATEGORIES, ...extraCategories];

  const sections = allCategories.map((category) => {
    const confirmed = items.filter((i) => i.status === "CONFIRMED" && i.categoryKey === category.key);
    const open = items.filter((i) => (i.status === "UNCLEAR" || i.status === "MISSING") && i.categoryKey === category.key);
    return {
      key: category.key,
      label: category.label,
      status: confirmed.length > 0 ? "confirmed" : "open",
      content: confirmed.length > 0 ? confirmed.map((i) => i.quote).join("; ") : "To be confirmed",
      confirmedItems: confirmed,
      openItems: open,
    };
  });

  const additionalNotes = items
    .filter((i) => i.status === "CONFIRMED" && i.categoryKey === "context")
    .map((i) => i.quote);

  return { sections, additionalNotes };
}
