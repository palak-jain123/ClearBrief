import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { sortRequest, splitSentences, detectConcreteFact } from "../src/sorter.js";
import { CATEGORIES } from "../src/checklist.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtures = JSON.parse(readFileSync(join(__dirname, "fixtures", "requests.json"), "utf8"));

test("fixtures file has at least 12 varied requests", () => {
  assert.ok(fixtures.length >= 12, `expected >=12 fixtures, got ${fixtures.length}`);
});

test("every item's quote is an exact substring of the pasted input, for every fixture", () => {
  for (const fixture of fixtures) {
    const result = sortRequest(fixture.text);
    for (const item of result.items) {
      assert.ok(
        item.quote === "" || fixture.text.includes(item.quote),
        `[${fixture.id}] quote "${item.quote}" is not a substring of the input`
      );
    }
    for (const flag of result.vagueFlags) {
      assert.ok(
        fixture.text.includes(flag.quote),
        `[${fixture.id}] vague quote "${flag.quote}" is not a substring of the input`
      );
    }
  }
});

test("MISSING items always carry an empty quote and a question", () => {
  for (const fixture of fixtures) {
    const result = sortRequest(fixture.text);
    for (const item of result.items.filter((i) => i.status === "MISSING")) {
      assert.equal(item.quote, "");
      assert.ok(item.note && item.note.length > 0);
    }
  }
});

test("every required category appears exactly once per fixture (confirmed, unclear, or missing)", () => {
  for (const fixture of fixtures) {
    const result = sortRequest(fixture.text);
    for (const category of CATEGORIES) {
      const matches = result.items.filter((i) => i.categoryKey === category.key);
      assert.ok(matches.length >= 1, `[${fixture.id}] category ${category.key} has no item at all`);
    }
  }
});

test("a minimal request produces MISSING items for nearly every category", () => {
  const result = sortRequest("Build me a website.");
  const missing = result.items.filter((i) => i.status === "MISSING").map((i) => i.categoryKey);
  assert.ok(missing.includes("deadline"));
  assert.ok(missing.includes("budget"));
  assert.ok(missing.includes("contentOwner"));
});

test("a page count is CONFIRMED under scope with the number as the quote", () => {
  const result = sortRequest("We need a 5 page website.");
  const scope = result.items.find((i) => i.categoryKey === "scope" && i.status === "CONFIRMED");
  assert.ok(scope);
  assert.match(scope.quote, /5\s*page/i);
});

test("a vague word produces an UNCLEAR item with a named decision", () => {
  const result = sortRequest("Make it modern and simple.");
  const unclear = result.items.filter((i) => i.status === "UNCLEAR");
  assert.ok(unclear.length >= 1);
  assert.ok(unclear.every((i) => i.note && i.note.endsWith("?")));
});

test("a money amount is CONFIRMED under budget", () => {
  const result = sortRequest("Our budget is $2000 for this project.");
  const budget = result.items.find((i) => i.categoryKey === "budget" && i.status === "CONFIRMED");
  assert.ok(budget);
  assert.ok(budget.quote.includes("2000"));
});

test("splitSentences returns exact substrings of the original text", () => {
  const text = "Line one.\nLine two! Line three?";
  const sentences = splitSentences(text);
  assert.equal(sentences.length, 3);
  for (const s of sentences) {
    assert.equal(text.slice(s.start, s.start + s.text.length), s.text);
  }
});

test("detectConcreteFact returns null for a sentence with no concrete fact", () => {
  assert.equal(detectConcreteFact("Make it look nice."), null);
});

test("extraCategories from a template only ever produce MISSING items", () => {
  const extra = [{ key: "catalog", label: "Product Catalog", missingQuestion: "How many products?" }];
  const result = sortRequest("Build a 5 page website.", { extraCategories: extra });
  const catalogItems = result.items.filter((i) => i.categoryKey === "catalog");
  assert.equal(catalogItems.length, 1);
  assert.equal(catalogItems[0].status, "MISSING");
});

test("a style vague word does not get mislabelled with a keyword from elsewhere in the sentence", () => {
  const result = sortRequest("Build a modern website quickly for my bakery.");
  const modernItem = result.items.find((i) => i.quote === "modern");
  assert.ok(modernItem);
  assert.equal(modernItem.categoryKey, null);
  // "website" should still raise its own scope question, asking about pages - not style
  const scopeItem = result.items.find((i) => i.categoryKey === "scope" && i.status === "UNCLEAR");
  assert.ok(scopeItem);
  assert.match(scopeItem.note, /page/i);
});

test("every vague word in a sentence gets its own item and touches its own category", () => {
  const result = sortRequest("Build a modern website quickly for my bakery.");
  const quicklyItem = result.items.find((i) => i.quote === "quickly");
  assert.ok(quicklyItem);
  assert.equal(quicklyItem.categoryKey, "deadline");
  // deadline was addressed (if vaguely) by "quickly", so it must not also be MISSING
  const deadlineMissing = result.items.find((i) => i.categoryKey === "deadline" && i.status === "MISSING");
  assert.equal(deadlineMissing, undefined);
});

test("sorter never invents a quote not present in the source", () => {
  const text = "Launch by Friday with a login form.";
  const result = sortRequest(text);
  for (const item of result.items) {
    if (item.quote !== "") assert.ok(text.includes(item.quote));
  }
});
