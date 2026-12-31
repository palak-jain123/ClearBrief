import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRequest } from "../src/sorter.js";
import { buildBrief } from "../src/brief.js";

test("open categories read 'To be confirmed', never a guess", () => {
  const result = sortRequest("Build me a website.");
  const brief = buildBrief(result);
  const scope = brief.sections.find((s) => s.key === "scope");
  assert.equal(scope.status, "open");
  assert.equal(scope.content, "To be confirmed");
});

test("confirmed categories fill in with the exact source quote", () => {
  const result = sortRequest("We need a 5 page website. Budget is $2000.");
  const brief = buildBrief(result);
  const scope = brief.sections.find((s) => s.key === "scope");
  const budget = brief.sections.find((s) => s.key === "budget");
  assert.equal(scope.status, "confirmed");
  assert.ok(scope.content.toLowerCase().includes("5"));
  assert.equal(budget.status, "confirmed");
  assert.ok(budget.content.includes("2000"));
});

test("context sentences surface as additional notes, not fabricated sections", () => {
  const result = sortRequest("I run a small bakery downtown.");
  const brief = buildBrief(result);
  assert.ok(brief.additionalNotes.some((n) => n.includes("bakery")));
});

test("buildBrief includes extra template categories as sections", () => {
  const extra = [{ key: "catalog", label: "Product Catalog", missingQuestion: "How many products?" }];
  const result = sortRequest("Build a 5 page website.", { extraCategories: extra });
  const brief = buildBrief(result, { extraCategories: extra });
  const catalog = brief.sections.find((s) => s.key === "catalog");
  assert.ok(catalog);
  assert.equal(catalog.status, "open");
});
